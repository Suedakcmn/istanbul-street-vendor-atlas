// Firestore veri modeli ve yazmalar. Koleksiyonlar Tabla ile ortaktır (aynı veritabanı):
//
// saticilar/{id}       ownerUid, ad, urun, izinNo, izinOnay, onayZamani, acik, lat, lng (yalnızca SON konum),
//                      sonSinyal (ms), mola, konumEtiketi, gunler (son 7 günün gün numaraları; konum değil),
//                      indirim {metin, fiyat, kalan, bitis} | null, aciklama, gorsel, satisModeli,
//                      calismaSaatleri, olusturma, demo? (repodaki mock satıcılar), seed? (belediye örnek verisi)
//   /urunler/{id}      ad, fiyat, gorsel, mevcut, olusturma
//   /yorumlar/{uid}    uid, puan (1–5), yorum, yazar, zaman — kişi başına bir değerlendirme
//   /puanlar/{id}      Tabla'nın QR puanları (puan, etiketler) — ortalamaya dahil edilir
//   /takipciler/{uid}  favoriye ekleyenler (satıcı "satıştayım" bildirimi için)
// talepler/{id}        urun, lat, lng (yaklaşık), bolge, zaman, musteriUid, adet, cevap, urunAdi, zamanTercihi,
//                      durum ('open' | 'cancelled'), konumMetni, seed?
// indirimler/{id}      saticiId, urun, metin, fiyat, kalan, zaman, seed? — belediyenin 7 günlük göstergesi
// kullanicilar/{uid}   ad, olusturma
//   /favoriler/{saticiId}, /bildirimler/{id} (tur, mesaj, okundu, zaman)
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { currentUser, ensureSignedIn, firestore, requireAccount } from "./firebase";
import {
  DAY,
  INDIRIM_SURESI,
  YAYIN_SURESI,
  categoryLabel,
  matchPlace,
  placeName,
  recentDays,
  type Discount,
  type LiveSession,
  type PublicProduct,
  type PublicReview,
  type SellingModel,
  type VendorDetail,
  type VendorSummary,
} from "./tabla";

// ---- Doküman tipleri ----
export type VendorDoc = {
  id: string;
  ownerUid: string | null;
  ad: string;
  urun: string;
  izinNo?: string | null;
  izinOnay?: boolean;
  onayZamani?: number | null;
  acik?: boolean;
  lat?: number | null;
  lng?: number | null;
  sonSinyal?: number;
  mola?: boolean;
  konumEtiketi?: string | null;
  gunler?: number[];
  not?: string;
  indirim?: { metin: string; fiyat?: string | number | null; kalan?: number | null; bitis: number } | null;
  fiyat?: number | null;
  aciklama?: string;
  gorsel?: string | null;
  satisModeli?: SellingModel;
  calismaSaatleri?: string | null;
  olusturma?: number;
  gorunur?: boolean;
  kartKabul?: boolean;
  demo?: boolean;
  seed?: boolean;
};

export type ProductDoc = { id: string; vendorId: string; ad: string; fiyat: number; gorsel?: string | null; mevcut?: boolean; olusturma?: number };
export type ReviewDoc = { id: string; vendorId: string; puan: number; yorum?: string; yazar?: string; zaman?: number; etiketler?: string[] };
export type DemandDoc = {
  id: string;
  urun: string;
  lat: number;
  lng: number;
  bolge: string;
  zaman: number;
  musteriUid: string | null;
  adet?: number;
  cevap?: { saticiId: string; saticiAd: string; metin: string; zaman: number } | null;
  urunAdi?: string;
  zamanTercihi?: string;
  durum?: "open" | "cancelled";
  konumMetni?: string;
  seed?: boolean;
};
export type DiscountDoc = { id: string; saticiId: string; urun: string; zaman: number; seed?: boolean };
export type NotificationDoc = { id: string; tur: string; mesaj: string; okundu: boolean; zaman: number };

// ---- Kurallar (tüm ekranlar aynı tanımı kullanır) ----
/** Yayında: "Buradayım" denmiş, konumu var ve son sinyal YAYIN_SURESI içinde. Mock satıcılar demo haritası boş kalmasın diye hep yayındadır. */
export const isLive = (v: VendorDoc, now = Date.now()) =>
  v.acik === true && typeof v.lat === "number" && typeof v.lng === "number" && (v.demo === true || now - (v.sonSinyal ?? 0) < YAYIN_SURESI);
/** Açık: yayında ve molada değil. Belediye sayıları ve "en yakın açık satıcı" bunu kullanır. */
export const isOpen = (v: VendorDoc, now = Date.now()) => isLive(v, now) && v.mola !== true;
export const discountActive = (v: VendorDoc, now = Date.now()) => isLive(v, now) && !!v.indirim && v.indirim.bitis > now;
export const demandQuantity = (t: DemandDoc) => (Number.isInteger(t.adet) && (t.adet ?? 0) > 0 ? t.adet! : 1);
export const isRealVendor = (v: VendorDoc) => v.demo !== true && v.seed !== true;

const iso = (ms: number) => new Date(ms).toISOString();

function priceText(price: string | number | null | undefined) {
  if (price === null || price === undefined || price === "") return null;
  return typeof price === "number" ? `${price} TL` : price;
}

export function sessionOf(v: VendorDoc, now = Date.now()): LiveSession | null {
  if (!isLive(v, now)) return null;
  const lat = v.lat!;
  const lng = v.lng!;
  const signal = v.sonSinyal ?? now;
  return {
    id: v.id,
    vendor_id: v.id,
    latitude: lat,
    longitude: lng,
    location_label: v.konumEtiketi || placeName({ lat, lng }),
    status: v.mola ? "paused" : "active",
    updated_at: iso(signal),
    expires_at: iso(signal + YAYIN_SURESI),
  };
}

export function discountOf(v: VendorDoc, now = Date.now()): Discount | null {
  if (!discountActive(v, now)) return null;
  const d = v.indirim!;
  return { text: d.metin, price: priceText(d.fiyat), remaining: d.kalan ?? null, ends_at: d.bitis };
}

export function summarize(v: VendorDoc, products: ProductDoc[], reviews: ReviewDoc[], now = Date.now()): VendorSummary {
  const rating = reviews.length
    ? Math.round((reviews.reduce((total, r) => total + r.puan, 0) / reviews.length) * 10) / 10
    : null;
  return {
    id: v.id,
    business_name: v.ad,
    category: v.urun,
    description: v.aciklama ?? v.not ?? "",
    image_url: v.gorsel ?? null,
    selling_model: v.satisModeli ?? "mobile",
    working_hours: v.calismaSaatleri ?? null,
    is_demo: v.demo === true || v.seed === true,
    active_session: sessionOf(v, now),
    average_rating: rating,
    review_count: reviews.length,
    product_count: products.filter((p) => p.mevcut !== false).length,
    permit_approved: v.izinOnay === true,
    permit_no: v.izinNo || null,
    discount: discountOf(v, now),
    card_accepted: v.kartKabul === true,
  };
}

export function toProduct(p: ProductDoc): PublicProduct {
  return { id: p.id, vendor_id: p.vendorId, name: p.ad, price: p.fiyat, image_url: p.gorsel ?? null, is_available: p.mevcut !== false };
}

export function toReview(r: ReviewDoc): PublicReview {
  // Tabla'nın QR puanlarında yorum yok; seçilen etiketler yorum yerine gösterilir.
  return {
    id: r.id,
    vendor_id: r.vendorId,
    rating: r.puan,
    comment: r.yorum ?? (r.etiketler ?? []).join(" · "),
    author_name: r.yazar ?? "Tabla kullanıcısı",
    created_at: iso(r.zaman ?? 0),
  };
}

export function detailOf(v: VendorDoc, products: ProductDoc[], reviews: ReviewDoc[], now = Date.now()): VendorDetail {
  return {
    ...summarize(v, products, reviews, now),
    products: products.map(toProduct).sort((a, b) => a.name.localeCompare(b.name, "tr")),
    reviews: reviews.map(toReview).sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

// ---- Yardımcılar ----
const db = () => firestore();
const vendorRef = (id: string) => doc(db(), "saticilar", id);

async function notify(recipients: Iterable<string>, tur: string, mesaj: string) {
  const ids = [...new Set(recipients)].filter(Boolean).slice(0, 400);
  if (!ids.length) return;
  const batch = writeBatch(db());
  const zaman = Date.now();
  ids.forEach((uid) => batch.set(doc(collection(db(), "kullanicilar", uid, "bildirimler")), { tur, mesaj: mesaj.slice(0, 300), okundu: false, zaman }));
  // Bildirim teslimi asıl işlemi bozmasın.
  await batch.commit().catch((error: unknown) => console.warn("Bildirim gönderilemedi", error));
}

/** Tek seferlik cihaz konumu (arka planda takip yok). */
export function devicePosition(timeout = 10_000): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return reject(new Error("unsupported"));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout, maximumAge: 30_000 },
    );
  });
}

// ---- Hesap ----
export async function saveProfileName(displayName: string) {
  const user = await requireAccount();
  const name = displayName.trim().slice(0, 60);
  if (!name) throw new Error("Görünen ad boş olamaz.");
  await setDoc(doc(db(), "kullanicilar", user.uid), { ad: name }, { merge: true });
  await updateProfile(user, { displayName: name });
}

export async function ensureProfile(displayName?: string | null) {
  const user = await requireAccount();
  const name = (displayName || user.displayName || user.email?.split("@")[0] || "Misafir").slice(0, 60);
  await setDoc(doc(db(), "kullanicilar", user.uid), { ad: name, olusturma: Date.now() }, { merge: true });
}

export async function toggleFavorite(vendorId: string, favorite: boolean) {
  const user = await requireAccount();
  const batch = writeBatch(db());
  const mine = doc(db(), "kullanicilar", user.uid, "favoriler", vendorId);
  const follower = doc(db(), "saticilar", vendorId, "takipciler", user.uid);
  if (favorite) {
    batch.set(mine, { zaman: Date.now() });
    batch.set(follower, { zaman: Date.now() });
  } else {
    batch.delete(mine);
    batch.delete(follower);
  }
  await batch.commit();
}

export async function upsertReview(vendorId: string, rating: number, comment: string, authorName: string) {
  const user = await requireAccount();
  await setDoc(doc(db(), "saticilar", vendorId, "yorumlar", user.uid), {
    uid: user.uid,
    puan: Math.min(5, Math.max(1, Math.round(rating))),
    yorum: comment.trim().slice(0, 300),
    yazar: (authorName || "Misafir").slice(0, 60),
    zaman: Date.now(),
  });
}

export async function markNotificationsRead(ids: string[]) {
  const user = await requireAccount();
  if (!ids.length) return;
  const batch = writeBatch(db());
  ids.forEach((id) => batch.update(doc(db(), "kullanicilar", user.uid, "bildirimler", id), { okundu: true }));
  await batch.commit();
}

// ---- Talepler ----
export async function createDemand(input: {
  category: string;
  productName: string;
  quantity: number;
  approximateArea: string;
  preferredTime: string;
}) {
  const user = await requireAccount();
  const mine = await getDocs(query(collection(db(), "talepler"), where("musteriUid", "==", user.uid)));
  const openRecent = mine.docs.filter((d) => d.data()["durum"] !== "cancelled" && Date.now() - (d.data()["zaman"] as number) < DAY);
  if (openRecent.length >= 10) throw new Error("Son 24 saatte en fazla 10 açık talep oluşturabilirsin.");

  // Konum: önce cihazdan (tek seferlik); izin yoksa yazılan yer simgesel yerlerden biriyle eşlenir.
  let point: { lat: number; lng: number } | null = null;
  try {
    point = await devicePosition();
  } catch {
    const place = matchPlace(input.approximateArea);
    if (place) point = { lat: place.lat, lng: place.lng };
  }
  if (!point) throw new Error("Konumun alınamadı. Konum izni ver ya da yaklaşık konuma bilinen bir yer yaz (örn. Karaköy, Sirkeci).");
  // Anonimlik: koordinat ~100 m'ye yuvarlanır.
  const lat = Math.round(point.lat * 1000) / 1000;
  const lng = Math.round(point.lng * 1000) / 1000;
  const quantity = Math.min(50, Math.max(1, Math.round(input.quantity)));
  const productName = input.productName.trim().slice(0, 40);
  const area = input.approximateArea.trim().slice(0, 40);
  await addDoc(collection(db(), "talepler"), {
    urun: input.category,
    lat,
    lng,
    bolge: placeName({ lat, lng }),
    zaman: Date.now(),
    musteriUid: user.uid,
    adet: quantity,
    cevap: null,
    urunAdi: productName,
    zamanTercihi: input.preferredTime,
    durum: "open",
    konumMetni: area,
  });

  const vendors = await getDocs(query(collection(db(), "saticilar"), where("urun", "==", input.category)));
  const owners = vendors.docs
    .map((d) => d.data()["ownerUid"] as string | null)
    .filter((uid): uid is string => !!uid && uid !== user.uid);
  await notify(owners, "new_demand", `Yeni talep: ${area} çevresinde ${quantity} adet ${productName}.`);
}

export async function cancelDemand(demandId: string) {
  await requireAccount();
  await updateDoc(doc(db(), "talepler", demandId), { durum: "cancelled" });
}

// ---- Satıcı ----
export async function createVendor(input: {
  businessName: string;
  category: string;
  description: string;
  sellingModel: SellingModel;
  workingHours: string;
  image: string | null;
}) {
  const user = await requireAccount();
  const ref = await addDoc(collection(db(), "saticilar"), {
    ownerUid: user.uid,
    ad: input.businessName.trim().slice(0, 60),
    urun: input.category,
    izinNo: "",
    izinOnay: false,
    onayZamani: null,
    acik: false,
    lat: null,
    lng: null,
    sonSinyal: 0,
    mola: false,
    konumEtiketi: null,
    gunler: [],
    not: "",
    indirim: null,
    aciklama: input.description.trim().slice(0, 300),
    gorsel: input.image,
    kartKabul: false,
    satisModeli: input.sellingModel,
    calismaSaatleri: input.workingHours.trim().slice(0, 60) || null,
    olusturma: Date.now(),
  });
  return ref.id;
}

export async function addProduct(vendorId: string, name: string, price: number) {
  await requireAccount();
  await addDoc(collection(db(), "saticilar", vendorId, "urunler"), {
    ad: name.trim().slice(0, 60),
    fiyat: price,
    gorsel: null,
    mevcut: true,
    olusturma: Date.now(),
  });
}

export const setProductAvailability = (vendorId: string, productId: string, available: boolean) =>
  updateDoc(doc(db(), "saticilar", vendorId, "urunler", productId), { mevcut: available });

export const deleteProduct = (vendorId: string, productId: string) => deleteDoc(doc(db(), "saticilar", vendorId, "urunler", productId));

/** "Satışa başla" = Buradayım: son konum üzerine yazılır, bugünün gün numarası eklenir. */
export async function startSelling(vendor: VendorDoc, position: { lat: number; lng: number }, label: string) {
  await requireAccount();
  const firstTime = !isLive(vendor);
  await updateDoc(vendorRef(vendor.id), {
    acik: true,
    lat: position.lat,
    lng: position.lng,
    konumEtiketi: label.trim().slice(0, 80) || placeName(position),
    sonSinyal: Date.now(),
    mola: false,
    bitti: null,
    gunler: recentDays(vendor.gunler),
  });
  if (firstTime) {
    const followers = await getDocs(collection(db(), "saticilar", vendor.id, "takipciler")).catch(() => null);
    if (followers) await notify(followers.docs.map((d) => d.id), "favorite_active", `${vendor.ad} şu anda satışta.`);
  }
}

export async function setSellingStatus(vendor: VendorDoc, status: "active" | "paused" | "ended") {
  await requireAccount();
  if (status === "ended") {
    // Kapatınca konum da silinir (konum geçmişi tutulmaz).
    await updateDoc(vendorRef(vendor.id), { acik: false, lat: null, lng: null, mola: false, konumEtiketi: null, indirim: null });
  } else if (status === "paused") {
    await updateDoc(vendorRef(vendor.id), { mola: true, sonSinyal: Date.now() });
  } else {
    // "Devam et" = Hâlâ buradayım.
    await updateDoc(vendorRef(vendor.id), { mola: false, sonSinyal: Date.now(), gunler: recentDays(vendor.gunler) });
  }
}

/** Tezgâh fotoğrafı (sıkıştırılmış data URL; Keşfet kartında ve satıcı sayfasında görünür). */
export async function saveVendorImage(vendorId: string, image: string) {
  await requireAccount();
  await updateDoc(vendorRef(vendorId), { gorsel: image });
}

/** "Kart geçer" anahtarı. Yalnızca bir işaret: ödeme bilgisi yazılmaz, ödeme alınmaz. */
export async function setCardAcceptance(vendorId: string, accepted: boolean) {
  await requireAccount();
  await updateDoc(vendorRef(vendorId), { kartKabul: accepted });
}

/** Demo ödeme ekranındaki birim fiyat: satıcının fiyatı, yoksa ilk eklenen (ana) mevcut ürünün fiyatı. */
export function unitPriceOf(
  v: Pick<VendorDoc, "fiyat"> | null | undefined,
  products: { fiyat: number; mevcut?: boolean; olusturma?: number }[],
  fallback = 20,
) {
  if (typeof v?.fiyat === "number" && v.fiyat > 0) return v.fiyat;
  const main = products
    .filter((p) => p.mevcut !== false && p.fiyat > 0)
    .sort((a, b) => (a.olusturma ?? 0) - (b.olusturma ?? 0))[0];
  return main?.fiyat ?? fallback;
}

export async function savePermitNumber(vendorId: string, permitNo: string) {
  await requireAccount();
  await updateDoc(vendorRef(vendorId), { izinNo: permitNo.trim().slice(0, 40) });
}

/** Gün sonu indirimi: satıcı dokümanına yazılır ve belediye için ayrı bir kayıt (satıcıId, ürün, zaman) tutulur. */
export async function announceDiscount(vendor: VendorDoc, input: { text: string; price: string; remaining: number | null }) {
  await requireAccount();
  if (!isLive(vendor)) throw new Error("İndirim yalnızca satıştayken duyurulur.");
  const now = Date.now();
  const metin = input.text.trim().slice(0, 80);
  if (!metin) throw new Error("İndirim metnini yaz.");
  const fiyat = input.price.trim().slice(0, 20) || null;
  const kalan = input.remaining && input.remaining > 0 ? Math.min(9999, Math.round(input.remaining)) : null;
  const batch = writeBatch(db());
  batch.update(vendorRef(vendor.id), { indirim: { metin, fiyat, kalan, bitis: now + INDIRIM_SURESI } });
  batch.set(doc(collection(db(), "indirimler")), { saticiId: vendor.id, urun: vendor.urun, metin, fiyat, kalan, zaman: now });
  await batch.commit();
}

export const removeDiscount = (vendorId: string) => updateDoc(vendorRef(vendorId), { indirim: null });

/** "İlgileniyorum": bölgedeki açık taleplere satıcının cevabı yazılır ve müşterilere bildirilir. */
export async function expressInterest(vendor: VendorDoc, category: string, area: string, demands: DemandDoc[]) {
  const user = await requireAccount();
  const targets = demands.filter(
    (d) => d.urun === category && d.bolge === area && d.durum !== "cancelled" && !d.cevap && d.musteriUid !== user.uid && Date.now() - d.zaman < DAY,
  );
  if (!targets.length) return { created: false };
  const metin = `${vendor.ad}, ${area} çevresindeki talebinle ilgilendiğini belirtti. Bu bir geliş sözü değildir.`;
  const batch = writeBatch(db());
  targets.forEach((d) => batch.update(doc(db(), "talepler", d.id), { cevap: { saticiId: vendor.id, saticiAd: vendor.ad, metin, zaman: Date.now() } }));
  await batch.commit();
  await notify(targets.map((d) => d.musteriUid).filter((uid): uid is string => !!uid), "demand_interest", metin);
  return { created: true };
}

/** Satıcı panelindeki "Komşular ne arıyor?" özeti: son 24 saatin açık talepleri bölge + ürüne göre. */
export function demandSummary(demands: DemandDoc[], now = Date.now()) {
  const groups = new Map<string, DemandDoc[]>();
  demands
    .filter((d) => d.durum !== "cancelled" && now - d.zaman < DAY)
    .forEach((d) => {
      const name = d.urunAdi || categoryLabel(d.urun);
      const key = [d.urun, name.toLocaleLowerCase("tr-TR"), d.bolge, d.zamanTercihi ?? "simdi"].join("|");
      groups.set(key, [...(groups.get(key) ?? []), d]);
    });
  return [...groups.values()]
    .map((list) => ({
      product_category: list[0]!.urun,
      product_name: list[0]!.urunAdi || categoryLabel(list[0]!.urun),
      approximate_area: list[0]!.bolge,
      preferred_time: list[0]!.zamanTercihi ?? "simdi",
      total_quantity: list.reduce((s, d) => s + demandQuantity(d), 0),
      request_count: new Set(list.map((d) => d.musteriUid ?? d.id)).size,
      latest_at: Math.max(...list.map((d) => d.zaman)),
    }))
    .sort((a, b) => b.total_quantity - a.total_quantity);
}

// ---- Belediye ----
/** Belediye onayı: yalnızca izinOnay ve onayZamani değişir (kurallar başka alana izin vermez). */
export async function approvePermit(vendorId: string) {
  await ensureSignedIn();
  await updateDoc(vendorRef(vendorId), { izinOnay: true, onayZamani: Date.now() });
}

export { currentUser };
