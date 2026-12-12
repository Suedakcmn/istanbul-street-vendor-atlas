// Repodaki mock satıcılar (drizzle/migrations/0001_import_tabla_demo_seed.sql: demo-01 … demo-10) ve
// Keşfet için eklenen demo-11 … demo-16, ürünleri ve değerlendirmeleriyle.
// Firestore'da sabit kimliklerle ve `demo: true` işaretiyle durur; eksikse ilk açılışta yazılır.
// `seed` işaretli değildir: belediyenin "Örnek veriyi sil" butonu bunları silmez.
// Demo oturumları kaynakta 30 gün açıktı; burada da süre dolmaz (demo haritası boş kalmasın diye).
import { doc, writeBatch } from "firebase/firestore";
import { ensureSignedIn, firestore } from "./firebase";
import type { Category, SellingModel } from "./tabla";

type DemoVendor = {
  id: string;
  ad: string;
  urun: Category;
  aciklama: string;
  gorsel: string;
  satisModeli: SellingModel;
  calismaSaatleri: string;
  kartKabul?: boolean;
  // Kaynaktaki canlı oturum (yoksa çevrimdışı)
  oturum: { lat: number; lng: number; etiket: string; dkOnce: number; mola?: boolean } | null;
  urunler: [ad: string, fiyat: number, gorsel: string | null, mevcut: boolean][];
  yorumlar: [puan: number, yorum: string, yazar: string, gunOnce: number][];
};

export const DEMO_VENDORS: DemoVendor[] = [
  {
    id: "demo-01", ad: "Ahmet Usta'nın Simitleri", urun: "simit", aciklama: "Beyazıt Meydanı'nda her sabah taze, çıtır simit. Çay da var.",
    gorsel: "tabla-simit-cart.jpg", satisModeli: "fixed", calismaSaatleri: "07:00 – 19:00", oturum: null,
    urunler: [["Simit", 25, "tabla-simit.jpg", true], ["Poğaça", 30, "tabla-pogaca.jpg", true], ["Açma", 30, null, true], ["Çay", 15, "tabla-cay.jpg", true]],
    yorumlar: [[5, "Simitler çıtır çıtır, çay da demli.", "Demo Kullanıcı A", 2], [4, "Sabah erken saatte bile sıcak simit vardı.", "Demo Kullanıcı B", 5]],
  },
  {
    id: "demo-02", ad: "Tarihi Simit Arabası", urun: "simit", aciklama: "Sultanahmet'te odun fırınından çıkan simitler.",
    gorsel: "tabla-simit-arabasi.jpg", satisModeli: "fixed", calismaSaatleri: "08:00 – 20:00",
    oturum: { lat: 41.006, lng: 28.9768, etiket: "Sultanahmet", dkOnce: 4 },
    urunler: [["Simit", 25, "tabla-simit.jpg", true], ["Peynirli Simit", 40, null, true], ["Ayran", 20, null, false]],
    yorumlar: [[5, "Susamı bol, tam kıvamında.", "Demo Kullanıcı C", 1]],
  },
  {
    id: "demo-03", ad: "Mehmet Usta Kestane", urun: "kestane", aciklama: "Közde kestane, külahta sıcacık.",
    gorsel: "tabla-kestane.jpg", satisModeli: "fixed", calismaSaatleri: "11:00 – 22:00",
    oturum: { lat: 41.0087, lng: 28.9712, etiket: "Çemberlitaş", dkOnce: 7 },
    urunler: [["Kestane (100 g)", 80, "tabla-kestane.jpg", true], ["Kestane (250 g)", 180, null, true]],
    yorumlar: [[5, "Kestaneler sıcak ve iri.", "Demo Kullanıcı A", 3], [4, "Külah biraz küçük ama lezzetli.", "Demo Kullanıcı D", 6]],
  },
  {
    id: "demo-04", ad: "Beyazıt Sokak Mısırı", urun: "misir", aciklama: "Közde ve haşlanmış mısır, bardakta tereyağlı mısır.",
    gorsel: "tabla-misir.jpg", satisModeli: "mobile", calismaSaatleri: "10:00 – 21:00",
    oturum: { lat: 41.00935, lng: 28.9669, etiket: "Beyazıt Meydanı", dkOnce: 2 },
    urunler: [["Közde Mısır", 50, "tabla-misir.jpg", true], ["Haşlanmış Mısır", 45, null, true], ["Bardakta Mısır", 60, "tabla-bardak-misir.jpg", true]],
    yorumlar: [[4, "Bardakta mısır çok güzel.", "Demo Kullanıcı B", 2]],
  },
  {
    id: "demo-05", ad: "Sokak Kahvesi", urun: "kahve_icecek", aciklama: "Kapalıçarşı kapısında kumda Türk kahvesi.",
    gorsel: "tabla-kahve.jpg", satisModeli: "fixed", calismaSaatleri: "09:00 – 19:00",
    oturum: { lat: 41.0103, lng: 28.9705, etiket: "Kapalıçarşı", dkOnce: 11 },
    urunler: [["Türk Kahvesi", 60, "tabla-kahve.jpg", true], ["Çay", 15, "tabla-cay.jpg", true], ["Filtre Kahve", 80, null, true], ["Salep", 70, null, false]],
    yorumlar: [[5, "Kumda kahve köpüklü geldi.", "Demo Kullanıcı C", 4]],
  },
  {
    id: "demo-06", ad: "Eminönü Meyve Tezgâhı", urun: "sebze", aciklama: "Mevsim meyvesi ve taze sıkılmış meyve suları.",
    gorsel: "tabla-meyve.jpg", satisModeli: "fixed", calismaSaatleri: "08:00 – 20:00",
    oturum: { lat: 41.017, lng: 28.9715, etiket: "Eminönü", dkOnce: 5 },
    urunler: [["Dilim Karpuz", 40, "tabla-meyve.jpg", true], ["Taze Nar Suyu", 70, null, true], ["Portakal Suyu", 60, null, true], ["Meyve Tabağı", 90, null, false]],
    yorumlar: [[4, "Nar suyu taze sıkılıyor.", "Demo Kullanıcı D", 1]],
  },
  {
    id: "demo-07", ad: "Hasan Usta Nohut Pilav", urun: "sokak_lezzetleri", aciklama: "Camekânlı arabada tereyağlı nohut pilav.",
    gorsel: "tabla-pilav.jpg", satisModeli: "mobile", calismaSaatleri: "11:00 – 23:00",
    oturum: { lat: 41.0146, lng: 28.9767, etiket: "Sirkeci", dkOnce: 9, mola: true },
    urunler: [["Nohut Pilav", 70, "tabla-pilav.jpg", true], ["Tavuklu Pilav", 100, null, true], ["Ayran", 20, null, true], ["Turşu Suyu", 30, null, true]],
    yorumlar: [[5, "Pilav tereyağlı, porsiyon doyurucu.", "Demo Kullanıcı A", 3]],
  },
  {
    id: "demo-08", ad: "Gül Abla Çiçek", urun: "cicek", aciklama: "Günlük taze gül, papatya ve karanfil.",
    gorsel: "tabla-cicek.jpg", satisModeli: "fixed", calismaSaatleri: "09:00 – 20:00",
    oturum: { lat: 41.0095, lng: 28.956, etiket: "Laleli", dkOnce: 3 },
    urunler: [["Gül (tek)", 40, "tabla-cicek.jpg", true], ["Papatya Demeti", 120, null, true], ["Karanfil Demeti", 150, null, true]],
    yorumlar: [[5, "Güller taptaze.", "Demo Kullanıcı B", 2]],
  },
  {
    id: "demo-09", ad: "Sultanahmet Mısırcısı", urun: "misir", aciklama: "Meydanın köşesinde sıcak mısır.",
    gorsel: "tabla-bardak-misir.jpg", satisModeli: "fixed", calismaSaatleri: "12:00 – 22:00", oturum: null,
    urunler: [["Bardakta Mısır", 60, "tabla-bardak-misir.jpg", true], ["Közde Mısır", 50, null, true]],
    yorumlar: [],
  },
  {
    id: "demo-10", ad: "Laleli Çay Arabası", urun: "kahve_icecek", aciklama: "Tavşan kanı çay, yanında poğaça.",
    gorsel: "tabla-cay.jpg", satisModeli: "mobile", calismaSaatleri: "07:00 – 18:00",
    oturum: { lat: 41.01, lng: 28.9585, etiket: "Laleli", dkOnce: 6 },
    urunler: [["Çay", 15, "tabla-cay.jpg", true], ["Oralet", 20, null, true], ["Poğaça", 30, "tabla-pogaca.jpg", true]],
    yorumlar: [],
  },
  {
    id: "demo-11", ad: "Galata Simitçisi", urun: "simit", aciklama: "Karaköy iskelesinde sabah simidi, yanında taze çay.",
    gorsel: "tabla-simit.jpg", satisModeli: "fixed", calismaSaatleri: "06:30 – 14:00", kartKabul: true,
    oturum: { lat: 41.0222, lng: 28.9758, etiket: "Karaköy", dkOnce: 3 },
    urunler: [["Simit", 25, "tabla-simit.jpg", true], ["Kaşarlı Simit", 45, null, true], ["Çay", 15, "tabla-cay.jpg", true]],
    yorumlar: [[5, "İskeleye inerken en güzel durak.", "Demo Kullanıcı E", 1], [5, "Kartla ödeyebilmek büyük kolaylık.", "Demo Kullanıcı F", 4]],
  },
  {
    id: "demo-12", ad: "Eminönü Kestane Kebap", urun: "kestane", aciklama: "Vapur yolunda közde kestane, kese kâğıdında.",
    gorsel: "tabla-kestane.jpg", satisModeli: "mobile", calismaSaatleri: "12:00 – 23:00", kartKabul: true,
    oturum: { lat: 41.0177, lng: 28.9738, etiket: "Eminönü İskelesi", dkOnce: 8 },
    urunler: [["Kestane (100 g)", 85, "tabla-kestane.jpg", true], ["Kestane (200 g)", 160, null, true]],
    yorumlar: [[5, "Sıcacık ve tam pişmiş.", "Demo Kullanıcı C", 2], [4, "Biraz sıra vardı ama değdi.", "Demo Kullanıcı G", 5]],
  },
  {
    id: "demo-13", ad: "Sirkeci Poğaçacısı", urun: "simit", aciklama: "Gar önünde günde üç kez çıkan sıcak poğaça.",
    gorsel: "tabla-pogaca.jpg", satisModeli: "fixed", calismaSaatleri: "07:00 – 16:00",
    oturum: { lat: 41.015, lng: 28.9772, etiket: "Sirkeci", dkOnce: 15 },
    urunler: [["Peynirli Poğaça", 30, "tabla-pogaca.jpg", true], ["Zeytinli Poğaça", 30, null, true], ["Açma", 30, null, false]],
    yorumlar: [[4, "Peynirlisi çok iyi.", "Demo Kullanıcı D", 3]],
  },
  {
    id: "demo-14", ad: "Mısır Çarşısı Kahvecisi", urun: "kahve_icecek", aciklama: "Çarşı kapısında taze çekilmiş Türk kahvesi ve salep.",
    gorsel: "tabla-kahve.jpg", satisModeli: "fixed", calismaSaatleri: "09:00 – 20:00", kartKabul: true,
    oturum: { lat: 41.0164, lng: 28.9703, etiket: "Mısır Çarşısı", dkOnce: 6 },
    urunler: [["Türk Kahvesi", 65, "tabla-kahve.jpg", true], ["Salep", 75, null, true], ["Çay", 15, "tabla-cay.jpg", true]],
    yorumlar: [[5, "Köpüğü yerinde.", "Demo Kullanıcı A", 2], [5, "Salebi tarçınlı ve koyu.", "Demo Kullanıcı H", 6], [4, "Güzel ama kalabalık.", "Demo Kullanıcı B", 7]],
  },
  {
    id: "demo-15", ad: "Gülhane Çiçekçisi", urun: "cicek", aciklama: "Park kapısında mevsim çiçekleri ve küçük buketler.",
    gorsel: "tabla-cicek.jpg", satisModeli: "mobile", calismaSaatleri: "10:00 – 19:00",
    oturum: { lat: 41.0128, lng: 28.9808, etiket: "Gülhane Parkı", dkOnce: 20, mola: true },
    urunler: [["Lale (tek)", 35, "tabla-cicek.jpg", true], ["Mevsim Buketi", 180, null, true]],
    yorumlar: [[5, "Buketler çok özenli.", "Demo Kullanıcı F", 3]],
  },
  {
    id: "demo-16", ad: "Süleymaniye Manavı", urun: "sebze", aciklama: "Tezgâhta günlük domates, biber, mevsim meyvesi.",
    gorsel: "tabla-meyve.jpg", satisModeli: "fixed", calismaSaatleri: "08:00 – 19:00", kartKabul: true,
    oturum: { lat: 41.016, lng: 28.9645, etiket: "Süleymaniye", dkOnce: 12 },
    urunler: [["Domates (kg)", 40, null, true], ["Mevsim Meyvesi (kg)", 60, "tabla-meyve.jpg", true], ["Biber (kg)", 50, null, true]],
    yorumlar: [[4, "Domatesler kokulu.", "Demo Kullanıcı G", 1], [5, "Fiyatlar uygun.", "Demo Kullanıcı E", 2]],
  },
];

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
let attempted = false;

/** Eksik mock satıcıları yazar. Her satıcı kendi toplu yazmasında (satıcı + ürünler + yorumlar) oluşturulur. */
export async function ensureDemoVendors(existingIds: string[]) {
  if (typeof window === "undefined" || attempted) return;
  const have = new Set(existingIds);
  const missing = DEMO_VENDORS.filter((v) => !have.has(v.id));
  if (!missing.length) return;
  // Sayfa başına bir deneme: kurallar reddederse döngüye girmesin.
  attempted = true;
  try {
    await ensureSignedIn();
    const db = firestore();
    const now = Date.now();
    for (const v of missing) {
      const batch = writeBatch(db);
      const ref = doc(db, "saticilar", v.id);
      batch.set(ref, {
        ownerUid: null,
        ad: v.ad,
        urun: v.urun,
        izinNo: "",
        izinOnay: false,
        onayZamani: null,
        acik: v.oturum !== null,
        lat: v.oturum?.lat ?? null,
        lng: v.oturum?.lng ?? null,
        sonSinyal: v.oturum ? now - v.oturum.dkOnce * MINUTE : 0,
        mola: v.oturum?.mola === true,
        konumEtiketi: v.oturum?.etiket ?? null,
        gunler: [],
        not: "",
        indirim: null,
        aciklama: v.aciklama,
        gorsel: v.gorsel,
        satisModeli: v.satisModeli,
        calismaSaatleri: v.calismaSaatleri,
        kartKabul: v.kartKabul === true,
        olusturma: now - 30 * DAY,
        demo: true,
      });
      v.urunler.forEach(([ad, fiyat, gorsel, mevcut], i) =>
        batch.set(doc(ref, "urunler", `p${i + 1}`), { ad, fiyat, gorsel, mevcut, olusturma: now - (v.urunler.length - i) * MINUTE }),
      );
      v.yorumlar.forEach(([puan, yorum, yazar, gunOnce], i) =>
        batch.set(doc(ref, "yorumlar", `demo-${i + 1}`), { uid: null, puan, yorum, yazar, zaman: now - gunOnce * DAY, demo: true }),
      );
      // Başka bir sekme aynı anda yazdıysa kurallar reddeder; sorun değil.
      await batch.commit().catch((error: unknown) => console.warn(`Mock satıcı yazılamadı: ${v.id}`, error));
    }
  } catch (error) {
    console.warn("Mock satıcılar yazılamadı", error);
  }
}
