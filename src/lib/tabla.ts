// "meyve_sebze" kategorisi Firestore'da Tabla'nın "sebze" anahtarıyla saklanır; ekranda değişen bir şey yok.
export const CATEGORY_OPTIONS = [
  { value: "all", label: "Tümü", short: "Tümü" },
  { value: "simit", label: "Simit & fırın", short: "Simit" },
  { value: "kestane", label: "Kestane", short: "Kestane" },
  { value: "misir", label: "Mısır", short: "Mısır" },
  { value: "sebze", label: "Meyve & sebze", short: "Meyve" },
  { value: "sokak_lezzetleri", label: "Sokak lezzetleri", short: "Sokak" },
  { value: "kahve_icecek", label: "Kahve & içecek", short: "Kahve" },
  { value: "cicek", label: "Çiçek", short: "Çiçek" },
  { value: "diger", label: "Diğer", short: "Diğer" },
] as const;

export const CATEGORY_VALUES = ["simit", "kestane", "misir", "sebze", "sokak_lezzetleri", "kahve_icecek", "cicek", "diger"] as const;
export type Category = (typeof CATEGORY_VALUES)[number];

export const TIME_OPTIONS = [
  { value: "simdi", label: "Şimdi" },
  { value: "sabah", label: "Sabah" },
  { value: "ogle", label: "Öğle" },
  { value: "ikindi", label: "İkindi" },
  { value: "aksam", label: "Akşam" },
] as const;

// ---- İş kuralları (Tabla ile ortak; aynı Firestore'u kullanan iki uygulama aynı tanımı kullanır) ----
const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** Son "Buradayım" sinyalinden bu kadar sonra satıcı hiçbir ekranda açık görünmez. */
export const YAYIN_SURESI = 3 * HOUR;
/** Gün sonu indirimi duyurusu bu kadar sürer. */
export const INDIRIM_SURESI = HOUR;
/** Belediye "talep var, satıcı yok" yarıçapı (metre). */
export const BOS_BOLGE_YARICAPI = 500;
/** Belediye "aktif satıcı": son 7 günde en az bu kadar farklı gün "Buradayım". */
export const AKTIF_GUN_ESIGI = 3;

/** Talepleri gruplamak için simgesel yerler: talebin bölgesi en yakın olanın adıdır. */
export const YERLER = [
  { ad: "Karaköy", lat: 41.0226, lng: 28.9765 },
  { ad: "Galata Köprüsü", lat: 41.0196, lng: 28.973 },
  { ad: "Eminönü İskelesi", lat: 41.0175, lng: 28.9742 },
  { ad: "Mısır Çarşısı", lat: 41.0166, lng: 28.9706 },
  { ad: "Tahtakale", lat: 41.0152, lng: 28.968 },
  { ad: "Sirkeci", lat: 41.0152, lng: 28.9768 },
  { ad: "Gülhane Parkı", lat: 41.013, lng: 28.9812 },
  { ad: "Süleymaniye", lat: 41.0162, lng: 28.9639 },
  { ad: "Cağaloğlu", lat: 41.0112, lng: 28.9757 },
  { ad: "Kapalıçarşı", lat: 41.0107, lng: 28.9681 },
  { ad: "Sahaflar Çarşısı", lat: 41.0101, lng: 28.9655 },
  { ad: "Beyazıt Meydanı", lat: 41.0104, lng: 28.9637 },
  { ad: "Laleli", lat: 41.0095, lng: 28.956 },
  { ad: "Çemberlitaş", lat: 41.0087, lng: 28.9714 },
  { ad: "Sultanahmet", lat: 41.0055, lng: 28.9768 },
] as const;

export type LatLng = { lat: number; lng: number };

/** Haversine, metre. */
export function distanceM(a: LatLng, b: LatLng) {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(x));
}

export function placeName(p: LatLng) {
  return YERLER.reduce((best, y) => (distanceM(p, y) < distanceM(p, best) ? y : best)).ad;
}

/** Serbest metni simgesel yerlerden biriyle eşler ("beyazıt" → Beyazıt Meydanı); bulamazsa null. */
export function matchPlace(text: string) {
  const norm = (s: string) => s.toLocaleLowerCase("tr-TR").replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
  const t = norm(text);
  if (!t) return null;
  return YERLER.find((y) => {
    const ad = norm(y.ad);
    return t.includes(ad) || ad.includes(t) || ad.split(" ").some((w) => w.length >= 4 && t.includes(w));
  }) ?? null;
}

export function centerOf(points: LatLng[]): LatLng {
  return {
    lat: points.reduce((s, p) => s + p.lat, 0) / points.length,
    lng: points.reduce((s, p) => s + p.lng, 0) / points.length,
  };
}

/** "350 m", "1,2 km" */
export function formatDistance(m: number) {
  return m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

/** İstanbul saatine göre gün numarası (Tabla ve firestore.rules ile aynı). */
export const dayNumber = (ms = Date.now()) => Math.floor((ms + 3 * HOUR) / DAY);

/** Son 7 günün "Buradayım" günleri: bugün eklenir, eskiler atılır. Konum değil, yalnızca gün numarası. */
export function recentDays(days: number[] | undefined, today = dayNumber()) {
  const set = new Set((days ?? []).filter((d) => d > today - 7));
  set.add(today);
  return [...set].sort((a, b) => a - b);
}

export const isActiveVendor = (days: number[] | undefined, today = dayNumber()) =>
  (days ?? []).filter((d) => d > today - 7).length >= AKTIF_GUN_ESIGI;

// ---- Ekran tipleri ----
export type SellingModel = "fixed" | "mobile";
export type SessionStatus = "active" | "paused" | "ended";

export type LiveSession = {
  id: string;
  vendor_id: string;
  latitude: number;
  longitude: number;
  location_label: string | null;
  status: SessionStatus;
  updated_at: string;
  expires_at: string;
};

export type Discount = {
  text: string;
  price: string | null;
  remaining: number | null;
  ends_at: number;
};

export type VendorSummary = {
  id: string;
  business_name: string;
  category: string;
  description: string;
  image_url: string | null;
  selling_model: SellingModel;
  working_hours: string | null;
  is_demo: boolean;
  active_session: LiveSession | null;
  average_rating: number | null;
  review_count: number;
  product_count: number;
  permit_approved: boolean;
  permit_no: string | null;
  discount: Discount | null;
  /** "Kart geçer": satıcı temassız ödeme kabul ediyor (şimdilik yalnızca bilgi; ödeme alınmaz). */
  card_accepted: boolean;
};

export type PublicProduct = {
  id: string;
  vendor_id: string;
  name: string;
  price: number;
  image_url: string | null;
  is_available: boolean;
};

export type PublicReview = {
  id: string;
  vendor_id: string;
  rating: number;
  comment: string;
  author_name: string;
  created_at: string;
};

export type VendorDetail = VendorSummary & {
  products: PublicProduct[];
  reviews: PublicReview[];
};

export function categoryLabel(value: string) {
  return CATEGORY_OPTIONS.find((category) => category.value === value)?.label ?? "Diğer";
}

export function categoryShort(value: string) {
  return CATEGORY_OPTIONS.find((category) => category.value === value)?.short ?? "Diğer";
}

export function timeLabel(value: string) {
  return TIME_OPTIONS.find((time) => time.value === value)?.label ?? value;
}

export function formatPrice(value: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(value);
}

export function relativeTime(value: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "şimdi güncellendi";
  if (minutes < 60) return `${minutes} dk önce güncellendi`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} saat önce güncellendi`;
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" }).format(new Date(value));
}

/** "şimdi", "12 dk önce", "5 saat önce", "3 gün önce" */
export function ago(ms: number, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - ms) / 60000));
  if (minutes < 1) return "şimdi";
  if (minutes < 60) return `${minutes} dk önce`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} saat önce`;
  return `${Math.floor(minutes / 1440)} gün önce`;
}
