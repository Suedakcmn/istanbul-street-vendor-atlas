import { beforeAll, describe, expect, it } from "vitest";
import { createUserWithEmailAndPassword, signInAnonymously, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where, deleteDoc } from "firebase/firestore";
import { firebaseAuth, firestore } from "@/lib/firebase";
import { ensureDemoVendors, DEMO_VENDORS } from "@/lib/demo-vendors";
import * as data from "@/lib/tabla-data";
import { loadSampleData, deleteSampleData } from "@/lib/belediye-seed";
import { dayNumber } from "@/lib/tabla";

import { connectFirestoreEmulator } from "firebase/firestore";
import { connectAuthEmulator } from "firebase/auth";

// İsteğe bağlı: Firestore kurallarını ve uygulamanın veri katmanını emülatörde uçtan uca dener.
//   npx firebase emulators:start --only firestore,auth --project demo-atlas
//   RUN_FIRESTORE_EMULATOR_TESTS=1 VITE_FIREBASE_PROJECT_ID=demo-atlas npx vitest run src/test/firestore-flow.test.ts
// Portlar: FIRESTORE_EMULATOR_HOST (127.0.0.1:8080), FIREBASE_AUTH_EMULATOR_HOST (127.0.0.1:9099).
const enabled = process.env["RUN_FIRESTORE_EMULATOR_TESTS"] === "1";
if (enabled) {
  const [fsHost, fsPort] = (process.env["FIRESTORE_EMULATOR_HOST"] ?? "127.0.0.1:8080").split(":");
  connectFirestoreEmulator(firestore(), fsHost!, Number(fsPort));
  connectAuthEmulator(firebaseAuth(), `http://${process.env["FIREBASE_AUTH_EMULATOR_HOST"] ?? "127.0.0.1:9099"}`, { disableWarnings: true });
}
const db = () => firestore();
const auth = () => firebaseAuth();
const denied = async (p: Promise<unknown>) => { await expect(p).rejects.toMatchObject({ code: "permission-denied" }); };
async function as(email: string) {
  await signOut(auth());
  try { await createUserWithEmailAndPassword(auth(), email, "secret123"); } catch { await signInWithEmailAndPassword(auth(), email, "secret123"); }
  await data.ensureProfile(email.split("@")[0]);
  return auth().currentUser!;
}
const vendorDoc = async (id: string) => ({ id, ...(await getDoc(doc(db(), "saticilar", id))).data() }) as data.VendorDoc;

describe.skipIf(!enabled)("Firestore akışı (emülatör)", () => {
  // Her çalıştırma temiz emülatörle başlar (yalnızca emülatör uç noktaları).
  beforeAll(async () => {
    const project = firestore().app.options.projectId;
    const fsHost = process.env["FIRESTORE_EMULATOR_HOST"] ?? "127.0.0.1:8080";
    const authHost = process.env["FIREBASE_AUTH_EMULATOR_HOST"] ?? "127.0.0.1:9099";
    await fetch(`http://${fsHost}/emulator/v1/projects/${project}/databases/(default)/documents`, { method: "DELETE" });
    await fetch(`http://${authHost}/emulator/v1/projects/${project}/accounts`, { method: "DELETE" });
  });

  it("mock satıcılar ürün ve puanlarıyla bir kez yazılır", async () => {
    await signOut(auth());
    await ensureDemoVendors([]);
    const v = await vendorDoc("demo-03");
    expect(v.ad).toBe("Mehmet Usta Kestane");
    expect(v.demo).toBe(true);
    const products = await getDocs(collection(db(), "saticilar", "demo-03", "urunler"));
    expect(products.size).toBe(2);
    const reviews = await getDocs(collection(db(), "saticilar", "demo-03", "yorumlar"));
    expect(reviews.size).toBe(2);
    const all = await getDocs(query(collection(db(), "saticilar"), where("demo", "==", true)));
    expect(all.size).toBe(DEMO_VENDORS.length);
    // ikinci kez oluşturma / sahipsiz güncelleme / ürün ekleme reddedilir
    await denied(setDoc(doc(db(), "saticilar", "demo-03"), { ...v, ad: "Hack" }));
    await denied(setDoc(doc(db(), "saticilar", "demo-03", "urunler", "x"), { ad: "x", fiyat: 1, gorsel: null, mevcut: true, olusturma: 1 }));
    await denied(setDoc(doc(db(), "saticilar", "demo-03", "yorumlar", "demo-9"), { uid: null, puan: 5, yorum: "x", yazar: "x", zaman: 1, demo: true }));
    // özet: ortalama 4.5
    const s = data.summarize(v, [], [{ id: "a", vendorId: "demo-03", puan: 5 }, { id: "b", vendorId: "demo-03", puan: 4 }]);
    expect(s.average_rating).toBe(4.5);
    expect(s.active_session?.status).toBe("active");
  });

  let vendorId = "";
  it("satıcı: kayıt, Buradayım (gün), izin no, indirim; onay alanına dokunamaz", async () => {
    const a = await as("satici@test.dev");
    vendorId = await data.createVendor({ businessName: "Ayşe'nin Çay Arabası", category: "kahve_icecek", description: "Çay", sellingModel: "mobile", workingHours: "", image: "data:image/jpeg;base64,/9j/4AAQSkZJRg==" });
    let v = await vendorDoc(vendorId);
    await data.startSelling(v, { lat: 41.0152, lng: 28.9768 }, "");
    v = await vendorDoc(vendorId);
    expect(v.gunler).toEqual([dayNumber()]);
    expect(v.konumEtiketi).toBe("Sirkeci");
    await data.savePermitNumber(vendorId, "FTH-2026-0001");
    await data.announceDiscount(await vendorDoc(vendorId), { text: "Son 10 çay yarı fiyatına", price: "10 TL", remaining: 10 });
    const ind = await getDocs(query(collection(db(), "indirimler"), where("saticiId", "==", vendorId)));
    expect(ind.size).toBe(1);
    expect(Object.keys(ind.docs[0]!.data()).sort()).toEqual(["fiyat", "kalan", "metin", "saticiId", "urun", "zaman"]);
    await denied(updateDoc(doc(db(), "saticilar", vendorId), { izinOnay: true, ad: "x" }));
    await denied(updateDoc(doc(db(), "saticilar", vendorId), { demo: true }));
    await data.addProduct(vendorId, "Çay", 15);
    // görsel ve "Kart geçer"
    expect((await vendorDoc(vendorId)).gorsel).toMatch(/^data:image\/jpeg;base64,/);
    await data.saveVendorImage(vendorId, "data:image/png;base64,iVBORw0KGgo=");
    await denied(updateDoc(doc(db(), "saticilar", vendorId), { gorsel: "data:text/html;base64,PHNjcmlwdD4=" }));
    await denied(updateDoc(doc(db(), "saticilar", vendorId), { gorsel: "data:image/jpeg;base64," + "A".repeat(240_001) }));
    await denied(updateDoc(doc(db(), "saticilar", vendorId), { kartKabul: "evet" }));
    await data.setCardAcceptance(vendorId, true);
    expect(data.summarize(await vendorDoc(vendorId), [], []).card_accepted).toBe(true);
    expect(data.unitPriceOf(await vendorDoc(vendorId), [{ fiyat: 15, olusturma: 3 }, { fiyat: 25, olusturma: 1 }, { fiyat: 10, olusturma: 0, mevcut: false }])).toBe(25);
    await data.setSellingStatus(await vendorDoc(vendorId), "paused");
    expect(data.isOpen(await vendorDoc(vendorId))).toBe(false);
    await data.setSellingStatus(await vendorDoc(vendorId), "active");
    expect(data.isOpen(await vendorDoc(vendorId))).toBe(true);
    expect(a.uid).toBeTruthy();
  });

  it("belediye (anonim oturum) yalnızca onay alanlarını yazar", async () => {
    await signOut(auth());
    await signInAnonymously(auth());
    await denied(updateDoc(doc(db(), "saticilar", vendorId), { izinOnay: true, onayZamani: Date.now(), ad: "x" }));
    await data.approvePermit(vendorId);
    const v = await vendorDoc(vendorId);
    expect(v.izinOnay).toBe(true);
    expect(typeof v.onayZamani).toBe("number");
    expect(data.summarize(v, [], []).permit_approved).toBe(true);
  });

  it("müşteri: talep (konum izni yok → yer adı), favori, değerlendirme, iptal; satıcı ilgilenir → bildirim", async () => {
    const b = await as("musteri@test.dev");
    await data.toggleFavorite(vendorId, true);
    await data.upsertReview(vendorId, 4, "Güzel çay", "musteri");
    await data.upsertReview(vendorId, 5, "Çok güzel çay", "musteri");
    const reviews = await getDocs(collection(db(), "saticilar", vendorId, "yorumlar"));
    expect(reviews.size).toBe(1);
    await data.createDemand({ category: "kahve_icecek", productName: "Çay", quantity: 3, approximateArea: "karaköy", preferredTime: "simdi" });
    const mine = await getDocs(query(collection(db(), "talepler"), where("musteriUid", "==", b.uid)));
    expect(mine.size).toBe(1);
    const t = mine.docs[0]!.data();
    expect(t["bolge"]).toBe("Karaköy");
    await expect(data.createDemand({ category: "kahve_icecek", productName: "Çay", quantity: 3, approximateArea: "evim", preferredTime: "simdi" })).rejects.toThrow(/Konumun alınamadı/);

    await as("satici@test.dev");
    await denied(setDoc(doc(db(), "saticilar", vendorId, "yorumlar", auth().currentUser!.uid), { uid: auth().currentUser!.uid, puan: 5, yorum: "", yazar: "x", zaman: 1 }));
    const vendorNotes = await getDocs(collection(db(), "kullanicilar", auth().currentUser!.uid, "bildirimler"));
    expect(vendorNotes.docs.map((d) => d.data()["mesaj"])).toContain("Yeni talep: karaköy çevresinde 3 adet Çay.");
    const all = (await getDocs(collection(db(), "talepler"))).docs.map((d) => ({ id: d.id, ...d.data() }) as data.DemandDoc);
    const summary = data.demandSummary(all);
    expect(summary[0]).toMatchObject({ approximate_area: "Karaköy", total_quantity: 3, request_count: 1 });
    const r = await data.expressInterest(await vendorDoc(vendorId), "kahve_icecek", "Karaköy", all);
    expect(r.created).toBe(true);

    await as("musteri@test.dev");
    const notes = await getDocs(collection(db(), "kullanicilar", b.uid, "bildirimler"));
    expect(notes.docs.some((d) => String(d.data()["mesaj"]).includes("ilgilendiğini"))).toBe(true);
    await data.markNotificationsRead(notes.docs.map((d) => d.id));
    await data.cancelDemand(mine.docs[0]!.id);
    // başkasının kişisel verisi okunamaz
    await as("satici@test.dev");
    await denied(getDocs(collection(db(), "kullanicilar", b.uid, "bildirimler")));
    await denied(getDoc(doc(db(), "kullanicilar", b.uid)));
    const followers = await getDocs(collection(db(), "saticilar", vendorId, "takipciler"));
    expect(followers.size).toBe(1);
  });

  it("örnek veri yükle / sil (seed: true)", async () => {
    await signOut(auth());
    await loadSampleData();
    const seeded = await getDocs(query(collection(db(), "saticilar"), where("seed", "==", true)));
    expect(seeded.size).toBe(6);
    const approved = seeded.docs.filter((d) => d.data()["izinOnay"] === true).length;
    expect(approved).toBe(5);
    const active = seeded.docs.filter((d) => data.isRealVendor({ id: d.id, ...d.data() } as data.VendorDoc) === false).length;
    expect(active).toBe(6);
    const n = await deleteSampleData();
    // 6 satıcı + 9 talep + 1 indirim + 23 puan
    expect(n).toBe(6 + 9 + 1 + 23);
    expect((await getDocs(query(collection(db(), "saticilar"), where("seed", "==", true)))).size).toBe(0);
    // mock satıcılar silinmedi
    expect((await getDoc(doc(db(), "saticilar", "demo-01"))).exists()).toBe(true);
    await denied(deleteDoc(doc(db(), "saticilar", "demo-01")));
  });
});
