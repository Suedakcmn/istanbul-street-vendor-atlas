// Belediye paneli demosu için örnek veri. Tüm dokümanlar seed: true ile işaretlenir ve tek tuşla silinir.
// (Tabla'daki örnek veriyle aynı senaryo: bir kısmı onaylı, biri onaysız ve izin no'lu, biri indirimde;
//  Karaköy'de yakınında açık kestaneci olmayan talepler; birkaç satıcıda son 7 günden 3+ farklı gün.)
import { collection, doc, getDocs, query, where, writeBatch } from "firebase/firestore";
import { ensureSignedIn, firestore } from "./firebase";
import { INDIRIM_SURESI, dayNumber, placeName, type Category } from "./tabla";

const MINUTE = 60_000;

type SeedVendor = {
  ad: string;
  urun: Category;
  lat?: number;
  lng?: number;
  dk?: number; // son "Buradayım" kaç dakika önce
  bittiDk?: number; // "Bitti" demiş: konumu yok
  bolge?: string;
  fiyat?: number;
  stok?: "bol" | "az";
  not: string;
  onay: boolean;
  izinNo: string;
  gorsel: string;
  indirim?: { metin: string; fiyat: string };
  kartKabul?: boolean;
  gunler: number[]; // bugünden kaç gün önce "Buradayım" dendi
  puanlar?: [number, string[]][];
};

const P = (n: number, puan: number, etiketler: string[]) => Array.from({ length: n }, () => [puan, etiketler] as [number, string[]]);

const VENDORS: SeedVendor[] = [
  { ad: "Hasan Abi", urun: "kestane", lat: 41.0173, lng: 28.9738, dk: 14, fiyat: 80, stok: "bol", not: "Sıcak sıcak", onay: true, izinNo: "FTH-2025-0412", gorsel: "tabla-kestane.jpg", kartKabul: true, gunler: [0, 1, 3, 5], puanlar: [...P(8, 5, ["Sıcak", "Güler yüzlü"]), ...P(3, 4, ["Sıcak"]), [4, ["Taze"]]] },
  { ad: "Ayşe Abla", urun: "misir", lat: 41.0193, lng: 28.9727, dk: 40, fiyat: 40, stok: "az", not: "Haşlama ve közleme", onay: true, izinNo: "FTH-2025-0388", gorsel: "tabla-misir.jpg", gunler: [0, 2, 4], puanlar: [[4, ["Sıcak"]], [5, ["Güler yüzlü", "Sıcak"]], [3, []]] },
  { ad: "Simitçi Kadir", urun: "simit", lat: 41.0149, lng: 28.9771, dk: 5, fiyat: 20, stok: "bol", not: "Taze çıktı", onay: true, izinNo: "FTH-2024-1190", gorsel: "tabla-simit-arabasi.jpg", kartKabul: true, indirim: { metin: "Son 20 simit yarı fiyatına", fiyat: "10 TL" }, gunler: [0], puanlar: [...P(4, 5, ["Taze", "Bol susamlı"]), [4, ["Taze"]], [4, ["Hızlı"]]] },
  { ad: "Kestaneci Mehmet", urun: "kestane", lat: 41.0103, lng: 28.9643, dk: 95, fiyat: 75, stok: "az", not: "", onay: false, izinNo: "FTH-2025-0731", gorsel: "tabla-kestane.jpg", gunler: [0, 1], puanlar: [[3, []], [4, ["Hızlı"]]] },
  { ad: "Simitçi Ali", urun: "simit", bittiDk: 12, bolge: "Sirkeci", not: "", onay: true, izinNo: "FTH-2024-0907", gorsel: "tabla-simit-cart.jpg", gunler: [0, 6] },
  { ad: "Sebzeci Nuri", urun: "sebze", lat: 41.0109, lng: 28.9662, dk: 60, fiyat: 35, stok: "bol", not: "Domates, biber, salatalık", onay: true, izinNo: "FTH-2023-0057", gorsel: "tabla-meyve.jpg", gunler: [0, 1, 2, 3] },
];

// [ürün, lat, lng, kaç dakika önce, adet]
const DEMANDS: [Category, number, number, number, number][] = [
  ["kestane", 41.0227, 28.9768, 4, 2],
  ["kestane", 41.0224, 28.9762, 10, 1],
  ["kestane", 41.0229, 28.9771, 16, 3],
  ["kestane", 41.0106, 28.9684, 9, 1],
  ["misir", 41.0108, 28.9679, 3, 1],
  ["simit", 41.0153, 28.9765, 120, 1],
  ["kestane", 41.0057, 28.9766, 180, 1],
  ["misir", 41.0053, 28.977, 360, 1],
  ["kestane", 41.0088, 28.9716, 600, 1],
];

export async function loadSampleData() {
  const user = await ensureSignedIn();
  const db = firestore();
  const now = Date.now();
  const today = dayNumber(now);
  const first = writeBatch(db);
  const toApprove: string[] = [];
  for (const s of VENDORS) {
    const ref = doc(collection(db, "saticilar"));
    const indirim = s.indirim ? { ...s.indirim, kalan: null, bitis: now + INDIRIM_SURESI - 15 * MINUTE } : null;
    const hasPosition = typeof s.lat === "number" && typeof s.lng === "number";
    first.set(ref, {
      ownerUid: user.uid,
      ad: s.ad,
      urun: s.urun,
      izinNo: s.izinNo,
      izinOnay: false,
      onayZamani: null,
      acik: !s.bittiDk,
      lat: s.lat ?? null,
      lng: s.lng ?? null,
      sonSinyal: s.bittiDk ? now - (s.bittiDk + 50) * MINUTE : now - (s.dk ?? 0) * MINUTE,
      mola: false,
      konumEtiketi: hasPosition ? placeName({ lat: s.lat!, lng: s.lng! }) : null,
      not: s.not,
      fiyat: s.fiyat ?? null,
      stok: s.stok ?? "bol",
      bitti: s.bittiDk ? { zaman: now - s.bittiDk * MINUTE, bolge: s.bolge ?? "" } : null,
      gunler: s.gunler.map((g) => today - g).sort((a, b) => a - b),
      indirim,
      aciklama: s.not,
      gorsel: s.gorsel,
      satisModeli: "mobile",
      calismaSaatleri: null,
      kartKabul: s.kartKabul === true,
      olusturma: now - 30 * 24 * 60 * MINUTE,
      seed: true,
    });
    if (s.onay) toApprove.push(ref.id);
    (s.puanlar ?? []).forEach(([puan, etiketler], i) =>
      first.set(doc(ref, "puanlar", `seed_${i}`), { puan, etiketler, zaman: now - (i + 1) * 3 * 60 * MINUTE, seed: true }),
    );
    if (indirim) {
      first.set(doc(collection(db, "indirimler")), {
        saticiId: ref.id,
        urun: s.urun,
        metin: indirim.metin,
        fiyat: indirim.fiyat,
        kalan: null,
        zaman: now - 15 * MINUTE,
        seed: true,
      });
    }
  }
  for (const [urun, lat, lng, dk, adet] of DEMANDS) {
    first.set(doc(collection(db, "talepler")), {
      urun,
      lat,
      lng,
      bolge: placeName({ lat, lng }),
      zaman: now - dk * MINUTE,
      musteriUid: user.uid,
      adet,
      cevap: null,
      durum: "open",
      seed: true,
    });
  }
  await first.commit();
  // Onay, kurallar gereği ayrı bir "belediye" güncellemesi olarak yazılır.
  const second = writeBatch(db);
  toApprove.forEach((id) => second.update(doc(db, "saticilar", id), { izinOnay: true, onayZamani: now }));
  await second.commit();
}

/** seed: true olan her şeyi siler; silinen kayıt sayısını döndürür. */
export async function deleteSampleData() {
  await ensureSignedIn();
  const db = firestore();
  const refs = [];
  for (const name of ["saticilar", "talepler", "indirimler"]) {
    const snapshot = await getDocs(query(collection(db, name), where("seed", "==", true)));
    for (const d of snapshot.docs) {
      if (name === "saticilar") {
        const ratings = await getDocs(query(collection(d.ref, "puanlar"), where("seed", "==", true)));
        refs.push(...ratings.docs.map((r) => r.ref));
      }
      refs.push(d.ref);
    }
  }
  // Alt koleksiyonlar önce silinir; toplu yazma en fazla 500 işlem alır.
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
  return refs.length;
}
