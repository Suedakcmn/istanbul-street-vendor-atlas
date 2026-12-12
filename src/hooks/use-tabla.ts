// Firestore onSnapshot dinleyicileri. Aynı veriyi dinleyen ekranlar tek bir aboneliği paylaşır;
// son kullanan ayrıldıktan kısa süre sonra abonelik kapanır. SSR'da veri yoktur (undefined).
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  collection,
  collectionGroup,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
  type QuerySnapshot,
} from "firebase/firestore";
import { toast } from "sonner";
import { firestore } from "@/lib/firebase";
import { ensureDemoVendors } from "@/lib/demo-vendors";
import { DAY } from "@/lib/tabla";
import {
  detailOf,
  summarize,
  type DemandDoc,
  type DiscountDoc,
  type NotificationDoc,
  type ProductDoc,
  type ReviewDoc,
  type VendorDoc,
} from "@/lib/tabla-data";

type Entry = { value: unknown; listeners: Set<() => void>; stop: (() => void) | undefined; timer: ReturnType<typeof setTimeout> | undefined };
const entries = new Map<string, Entry>();
let warned = false;

function failed(error: unknown) {
  console.error(error);
  if (warned) return;
  warned = true;
  toast.error("Veritabanına bağlanılamadı. Firebase ayarlarını ve güvenlik kurallarını kontrol et.");
}

function useLive<T>(key: string | null, start: (emit: (value: T) => void) => () => void): T | undefined {
  const startRef = useRef(start);
  startRef.current = start;
  const subscribe = useMemo(
    () => (onChange: () => void) => {
      if (!key) return () => {};
      let entry = entries.get(key);
      if (!entry) {
        entry = { value: undefined, listeners: new Set(), stop: undefined, timer: undefined };
        entries.set(key, entry);
      }
      const e = entry;
      if (e.timer) clearTimeout(e.timer);
      e.timer = undefined;
      e.listeners.add(onChange);
      if (!e.stop) {
        try {
          e.stop = startRef.current((value) => {
            e.value = value;
            e.listeners.forEach((listener) => listener());
          });
        } catch (error) {
          failed(error);
          e.stop = () => {};
        }
      }
      return () => {
        e.listeners.delete(onChange);
        if (e.listeners.size) return;
        e.timer = setTimeout(() => {
          e.stop?.();
          entries.delete(key);
        }, 30_000);
      };
    },
    [key],
  );
  return useSyncExternalStore(
    subscribe,
    () => (key ? (entries.get(key)?.value as T | undefined) : undefined),
    () => undefined,
  );
}

const rows = <T,>(snapshot: QuerySnapshot<DocumentData>) => snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
/** Alt koleksiyon dokümanını bağlı olduğu satıcıyla birlikte döndürür. */
const childRows = <T,>(snapshot: QuerySnapshot<DocumentData>) =>
  snapshot.docs.map((d) => ({ id: d.id, vendorId: d.ref.parent.parent?.id ?? "", ...d.data() }) as T);

/** Süreye bağlı değerler (açık mı, son 24 saat…) için periyodik yeniden çizim. */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

// ---- Herkese açık veriler ----
export function useVendorDocs() {
  return useLive<VendorDoc[]>("saticilar", (emit) =>
    onSnapshot(
      collection(firestore(), "saticilar"),
      (snapshot) => {
        const list = rows<VendorDoc>(snapshot);
        emit(list);
        if (!snapshot.metadata.fromCache) void ensureDemoVendors(list.map((v) => v.id));
      },
      failed,
    ),
  );
}

function useProductDocs() {
  return useLive<ProductDoc[]>("urunler", (emit) =>
    onSnapshot(collectionGroup(firestore(), "urunler"), (s) => emit(childRows<ProductDoc>(s)), failed),
  );
}

function useReviewDocs() {
  // Repodaki değerlendirmeler (yorumlar) ve Tabla'nın QR puanları birlikte.
  const comments = useLive<ReviewDoc[]>("yorumlar", (emit) =>
    onSnapshot(collectionGroup(firestore(), "yorumlar"), (s) => emit(childRows<ReviewDoc>(s)), failed),
  );
  const ratings = useLive<ReviewDoc[]>("puanlar", (emit) =>
    onSnapshot(collectionGroup(firestore(), "puanlar"), (s) => emit(childRows<ReviewDoc>(s)), () => emit([])),
  );
  return useMemo(() => (comments ? [...comments, ...(ratings ?? [])] : undefined), [comments, ratings]);
}

function groupBy<T extends { vendorId: string }>(list: T[] | undefined) {
  const map = new Map<string, T[]>();
  (list ?? []).forEach((item) => map.set(item.vendorId, [...(map.get(item.vendorId) ?? []), item]));
  return map;
}

/** Müşteri haritası: görünür satıcıların özeti (puanlar, ürün sayısı, canlı durum, izin, indirim). */
export function usePublicVendors() {
  const vendors = useVendorDocs();
  const products = useProductDocs();
  const reviews = useReviewDocs();
  const now = useNow();
  return useMemo(() => {
    if (!vendors) return undefined;
    const productsBy = groupBy(products);
    const reviewsBy = groupBy(reviews);
    return vendors
      .filter((v) => v.gorunur !== false && typeof v.ad === "string")
      .map((v) => summarize(v, productsBy.get(v.id) ?? [], reviewsBy.get(v.id) ?? [], now))
      .sort((a, b) => a.business_name.localeCompare(b.business_name, "tr"));
  }, [vendors, products, reviews, now]);
}

export function useVendorDetail(vendorId: string) {
  const vendors = useVendorDocs();
  const products = useProductDocs();
  const reviews = useReviewDocs();
  const now = useNow();
  return useMemo(() => {
    if (!vendors) return undefined;
    const vendor = vendors.find((v) => v.id === vendorId && v.gorunur !== false);
    if (!vendor) return null;
    return detailOf(
      vendor,
      (products ?? []).filter((p) => p.vendorId === vendorId),
      (reviews ?? []).filter((r) => r.vendorId === vendorId),
      now,
    );
  }, [vendors, products, reviews, vendorId, now]);
}

export function useVendorProducts(vendorId: string | null) {
  const products = useProductDocs();
  return useMemo(
    () => (products ?? []).filter((p) => p.vendorId === vendorId).sort((a, b) => (b.olusturma ?? 0) - (a.olusturma ?? 0)),
    [products, vendorId],
  );
}

/** Son 24 saatin talepleri (pencere abonelik anında başlar; ekranlar ayrıca `now` ile süzer). */
export function useRecentDemands() {
  return useLive<DemandDoc[]>("talepler-24s", (emit) =>
    onSnapshot(
      query(collection(firestore(), "talepler"), where("zaman", ">=", Date.now() - DAY)),
      (s) => emit(rows<DemandDoc>(s).filter((t) => typeof t.lat === "number" && typeof t.lng === "number")),
      failed,
    ),
  );
}

export function useRecentDiscounts() {
  return useLive<DiscountDoc[]>("indirimler-7g", (emit) =>
    onSnapshot(query(collection(firestore(), "indirimler"), where("zaman", ">=", Date.now() - 7 * DAY)), (s) => emit(rows<DiscountDoc>(s)), failed),
  );
}

// ---- Kişisel veriler ----
export function useProfile(uid: string | undefined) {
  return useLive<{ ad?: string } | null>(uid ? `profil:${uid}` : null, (emit) =>
    onSnapshot(doc(firestore(), "kullanicilar", uid!), (s) => emit(s.exists() ? (s.data() as { ad?: string }) : null), failed),
  );
}

export function useFavoriteIds(uid: string | undefined) {
  return useLive<{ id: string; zaman: number }[]>(uid ? `favoriler:${uid}` : null, (emit) =>
    onSnapshot(collection(firestore(), "kullanicilar", uid!, "favoriler"), (s) => emit(rows(s)), failed),
  );
}

export function useMyDemands(uid: string | undefined) {
  return useLive<DemandDoc[]>(uid ? `taleplerim:${uid}` : null, (emit) =>
    onSnapshot(
      query(collection(firestore(), "talepler"), where("musteriUid", "==", uid!)),
      (s) => emit(rows<DemandDoc>(s).sort((a, b) => b.zaman - a.zaman).slice(0, 50)),
      failed,
    ),
  );
}

export function useNotifications(uid: string | undefined) {
  return useLive<NotificationDoc[]>(uid ? `bildirimler:${uid}` : null, (emit) =>
    onSnapshot(
      query(collection(firestore(), "kullanicilar", uid!, "bildirimler"), orderBy("zaman", "desc")),
      (s) => emit(rows<NotificationDoc>(s).slice(0, 30)),
      failed,
    ),
  );
}

/** Giriş yapan kullanıcının satıcı kaydı (örnek/mock kayıtlar hariç). */
export function useMyVendor(uid: string | undefined) {
  return useLive<VendorDoc | null>(uid ? `saticim:${uid}` : null, (emit) =>
    onSnapshot(
      query(collection(firestore(), "saticilar"), where("ownerUid", "==", uid!)),
      (s) => {
        const mine = rows<VendorDoc>(s)
          .filter((v) => v.seed !== true && v.demo !== true)
          .sort((a, b) => (a.olusturma ?? 0) - (b.olusturma ?? 0));
        emit(mine[0] ?? null);
      },
      failed,
    ),
  );
}
