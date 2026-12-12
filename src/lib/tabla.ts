export const CATEGORY_OPTIONS = [
  { value: "all", label: "Tümü", short: "Tümü" },
  { value: "simit", label: "Simit & fırın", short: "Simit" },
  { value: "kestane", label: "Kestane", short: "Kestane" },
  { value: "misir", label: "Mısır", short: "Mısır" },
  { value: "meyve_sebze", label: "Meyve & sebze", short: "Meyve" },
  { value: "sokak_lezzetleri", label: "Sokak lezzetleri", short: "Sokak" },
  { value: "kahve_icecek", label: "Kahve & içecek", short: "Kahve" },
  { value: "cicek", label: "Çiçek", short: "Çiçek" },
  { value: "diger", label: "Diğer", short: "Diğer" },
] as const;

export const TIME_OPTIONS = [
  { value: "simdi", label: "Şimdi" },
  { value: "sabah", label: "Sabah" },
  { value: "ogle", label: "Öğle" },
  { value: "ikindi", label: "İkindi" },
  { value: "aksam", label: "Akşam" },
] as const;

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
