import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, Bell, Camera, Check, CirclePause, CirclePlay, CreditCard, Hand, ImagePlus, MapPin, Nfc, Package, Percent, Plus, Radio, Smartphone, Trash2, Store, X } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/app-header";
import { Switch } from "@/components/ui/switch";
import { compressImage } from "@/lib/image";
import { tablaImage } from "@/lib/tabla-assets";
import {
  addProduct,
  announceDiscount,
  createVendor,
  deleteProduct,
  demandSummary,
  expressInterest,
  removeDiscount,
  savePermitNumber,
  saveVendorImage,
  setCardAcceptance,
  sessionOf,
  setProductAvailability,
  setSellingStatus,
  startSelling,
  discountOf,
  type VendorDoc,
} from "@/lib/tabla-data";
import { CATEGORY_OPTIONS, categoryLabel, formatPrice, relativeTime, timeLabel, type SellingModel } from "@/lib/tabla";
import { useAuth } from "@/hooks/use-auth";
import { useMyVendor, useNotifications, useNow, useRecentDemands, useVendorProducts } from "@/hooks/use-tabla";

export const Route = createFileRoute("/_authenticated/vendor-dashboard")({
  head: () => ({ meta: [
    { title: "Satıcı paneli | Tabla" },
    { name: "description", content: "Tabla satıcı profilini, ürünlerini, canlı satış konumunu ve müşteri taleplerini yönet." },
    { property: "og:title", content: "Tabla satıcı paneli" },
    { property: "og:description", content: "Tezgâhını haritaya taşı, ürünlerini ve canlı satışını yönet." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: VendorDashboardPage,
});

const errorText = (error: unknown, fallback: string) => (error instanceof Error && !("code" in error) ? error.message : fallback);

function VendorOnboarding() {
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  async function pickImage(file: File | undefined) {
    if (!file) return;
    try { setImage(await compressImage(file)); } catch (error) { toast.error(errorText(error, "Fotoğraf okunamadı.")); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!image) { toast.error("Tezgâhının bir fotoğrafını ekle; komşuların seni Keşfet'te bununla görecek."); return; }
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await createVendor({
        image,
        businessName: String(form.get("businessName")),
        category: String(form.get("category")),
        description: String(form.get("description")),
        sellingModel: String(form.get("sellingModel")) as SellingModel,
        workingHours: String(form.get("workingHours")),
      });
      toast.success("Satıcı profilin hazır. Şimdi ürünlerini ekleyebilirsin.");
    } catch (error) { toast.error(errorText(error, "Satıcı profili oluşturulamadı.")); }
    setBusy(false);
  }
  return <div className="mx-auto max-w-3xl px-5 py-12"><div className="panel p-6 md:p-10"><span className="grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground"><Store /></span><p className="eyebrow mt-6 text-primary">Kendi tablanı haritaya taşı</p><h1 className="display-title mt-3 text-4xl md:text-5xl">Tezgâhını komşularınla buluştur.</h1><p className="mt-4 leading-7 text-muted-foreground">Satıcı profilini oluştur, ürünlerini ekle ve satışa başladığında konumunu komşularınla paylaş.</p><form onSubmit={(event) => void submit(event)} className="mt-8 grid gap-5 sm:grid-cols-2"><label><span className="field-label">İşletme veya tezgâh adı</span><input name="businessName" className="field" required minLength={2} maxLength={60} placeholder="Örn. Ayşe'nin Çay Arabası" /></label><label><span className="field-label">Kategori</span><select name="category" className="field">{CATEGORY_OPTIONS.filter((item) => item.value !== "all").map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label className="sm:col-span-2"><span className="field-label">Kısa tanıtım</span><textarea name="description" className="field min-h-24" maxLength={300} placeholder="Ne satıyorsun, komşuların seni nereden tanıyor?" /></label><label><span className="field-label">Satış şekli</span><select name="sellingModel" className="field"><option value="fixed">Sabit nokta</option><option value="mobile">Gezici satıcı</option></select></label><label><span className="field-label">Çalışma saatleri</span><input name="workingHours" className="field" maxLength={60} placeholder="Örn. 08:00 – 20:00" /></label><div className="sm:col-span-2"><span className="field-label">Tezgâh fotoğrafı</span><label className="flex cursor-pointer items-center gap-4 rounded-2xl border border-dashed border-input bg-card p-3 transition-colors hover:bg-secondary">{image ? <img src={image} alt="Seçilen tezgâh fotoğrafı" className="h-20 w-28 shrink-0 rounded-xl object-cover" /> : <span className="grid h-20 w-28 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground"><ImagePlus className="h-6 w-6" /></span>}<span className="text-sm"><span className="font-semibold">{image ? "Fotoğrafı değiştir" : "Fotoğraf yükle"}</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">Keşfet'te tezgâhın bu fotoğrafla görünür. JPEG veya PNG.</span></span><input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" onChange={(event) => void pickImage(event.target.files?.[0])} /></label></div><button className="button-primary sm:col-span-2" disabled={busy}>Satıcı profilimi oluştur</button></form></div></div>;
}

function VendorDashboardPage() {
  const { user } = useAuth();
  const vendor = useMyVendor(user?.id);
  if (vendor === undefined) return <div className="min-h-screen"><AppHeader /><div className="empty-state mx-auto mt-20 max-w-lg">Satıcı hesabın yükleniyor…</div></div>;
  if (!vendor) return <div className="min-h-screen"><AppHeader /><VendorOnboarding /></div>;
  return <div className="min-h-screen"><AppHeader /><VendorWorkspace key={vendor.id} vendor={vendor} /></div>;
}

function PermitCard({ vendor }: { vendor: VendorDoc }) {
  const [permitNo, setPermitNo] = useState(vendor.izinNo ?? "");
  const [busy, setBusy] = useState(false);
  const approved = vendor.izinOnay === true;
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try { await savePermitNumber(vendor.id, permitNo); toast.success(approved ? "İzin numaran güncellendi." : "İzin numaran belediye onayına gönderildi."); }
    catch (error) { toast.error(errorText(error, "İzin numarası kaydedilemedi.")); }
    setBusy(false);
  }
  return <section className="panel p-5"><p className="eyebrow text-muted-foreground">Satış izni</p><h2 className="mt-2 font-display text-xl font-semibold">{approved ? "Belediye izinli" : "Belediye onayı"}</h2>
    <span className={`badge mt-3 ${approved ? "badge-live" : "badge-warm"}`}>{approved ? <><BadgeCheck className="h-3.5 w-3.5" /> Belediye izinli</> : vendor.izinNo ? "Onay bekliyor" : "İzin no girilmedi"}</span>
    <p className="mt-4 text-sm leading-6 text-muted-foreground">{approved ? "İzin onaylandı. Haritada ve tezgâh sayfanda “Belediye izinli” işareti görünüyor." : "Belediye izin numaranı yaz. Belediye onayladığında haritada ve tezgâh sayfanda “Belediye izinli” işareti görünür."}</p>
    <form onSubmit={(event) => void save(event)} className="mt-5 grid gap-3"><label><span className="field-label">İzin no</span><input className="field" maxLength={40} value={permitNo} onChange={(event) => setPermitNo(event.target.value)} placeholder="Örn. FTH-2025-0412" /></label><button className="button-secondary w-full" disabled={busy || permitNo.trim() === (vendor.izinNo ?? "")}>{busy ? "Kaydediliyor…" : "İzin numarasını kaydet"}</button></form>
  </section>;
}

function DiscountCard({ vendor, live }: { vendor: VendorDoc; live: boolean }) {
  const now = useNow(30_000);
  const discount = discountOf(vendor, now);
  const [text, setText] = useState("");
  const [price, setPrice] = useState("");
  const [remaining, setRemaining] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await announceDiscount(vendor, { text, price, remaining: remaining ? Number(remaining) : null });
      setText(""); setPrice(""); setRemaining("");
      toast.success("İndirim duyuruldu; bir saat boyunca haritada görünür.");
    } catch (error) { toast.error(errorText(error, "İndirim duyurulamadı.")); }
    setBusy(false);
  }
  return <section className="panel p-5"><div className="flex items-center gap-2"><Percent className="text-primary" /><h2 className="font-display text-xl font-semibold">Gün sonu indirimi</h2></div>
    {discount ? <div className="mt-4 rounded-xl bg-accent p-3 text-sm leading-5 text-accent-foreground"><p className="font-semibold">{discount.text}</p><p className="mt-1 text-xs opacity-80">{[discount.price, discount.remaining ? `${discount.remaining} adet kaldı` : null, `${Math.max(1, Math.round((discount.ends_at - now) / 60000))} dk sonra biter`].filter(Boolean).join(" · ")}</p><button className="button-ghost mt-2 !min-h-8 !px-2" disabled={busy} onClick={() => { setBusy(true); void removeDiscount(vendor.id).catch(() => toast.error("İndirim kaldırılamadı.")).finally(() => setBusy(false)); }}><X className="h-4 w-4" /> İndirimi kaldır</button></div>
      : <form onSubmit={(event) => void submit(event)} className="mt-4 grid gap-3"><input className="field" required maxLength={80} value={text} onChange={(event) => setText(event.target.value)} placeholder="Örn. Son 20 simit yarı fiyatına" disabled={!live} /><div className="grid grid-cols-2 gap-3"><input className="field" maxLength={20} value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Fiyat (isteğe bağlı)" disabled={!live} /><input className="field" type="number" min={1} max={9999} value={remaining} onChange={(event) => setRemaining(event.target.value)} placeholder="Kalan adet" disabled={!live} /></div><button className="button-primary w-full" disabled={busy || !live}>İndirim duyur</button></form>}
    <p className="mt-3 text-xs leading-5 text-muted-foreground">{live ? "Elinde kalanı israf etme: indirim bir saat boyunca haritada görünür." : "İndirim yalnızca satıştayken duyurulur."}</p>
  </section>;
}

function CardPaymentCard({ vendor }: { vendor: VendorDoc }) {
  const [busy, setBusy] = useState(false);
  const on = vendor.kartKabul === true;
  async function toggle(next: boolean) {
    setBusy(true);
    try { await setCardAcceptance(vendor.id, next); } catch (error) { toast.error(errorText(error, "Ayar kaydedilemedi.")); }
    setBusy(false);
  }
  return <section className="panel p-5"><div className="flex items-center gap-2"><CreditCard className="text-primary" /><h2 className="font-display text-xl font-semibold">Kartla ödeme <span className="text-muted-foreground">(yakında)</span></h2></div>
    <label className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-secondary p-3"><span><span className="block text-sm font-semibold">Kart geçer</span><span className="block text-xs text-muted-foreground">Müşteriler "Temassız ödeme kabul eder" işaretini görür.</span></span><Switch checked={on} disabled={busy} onCheckedChange={(next) => void toggle(next)} aria-label="Kart geçer" /></label>
    {on && <Link to="/satici/pos-kurulum" className="button-secondary mt-4 w-full"><Smartphone className="h-4 w-4" /> Telefonunu POS'a çevir</Link>}
    <p className="mt-3 text-xs leading-5 text-muted-foreground">Partner banka entegrasyonu yakında. Şimdilik yalnızca tasarım önizlemesi; ödeme alınmaz.</p>
  </section>;
}

function VendorWorkspace({ vendor }: { vendor: VendorDoc }) {
  const { user } = useAuth();
  const now = useNow();
  const products = useVendorProducts(vendor.id);
  const recentDemands = useRecentDemands();
  const notifications = useNotifications(user?.id);
  const session = sessionOf(vendor, now);
  const demands = demandSummary(recentDemands ?? [], now);
  const [showProduct, setShowProduct] = useState(false);
  const [productName, setProductName] = useState("");
  const [price, setPrice] = useState("");
  const [locationLabel, setLocationLabel] = useState(vendor.konumEtiketi ?? "");
  const [busy, setBusy] = useState(false);

  async function changeImage(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try { await saveVendorImage(vendor.id, await compressImage(file)); toast.success("Tezgâh fotoğrafın güncellendi."); }
    catch (error) { toast.error(errorText(error, "Fotoğraf kaydedilemedi.")); }
    setBusy(false);
  }

  async function run(action: () => Promise<unknown>, fallback: string) {
    setBusy(true);
    try { await action(); } catch (error) { toast.error(errorText(error, fallback)); }
    setBusy(false);
  }

  async function submitProduct(event: FormEvent) {
    event.preventDefault(); setBusy(true);
    try { await addProduct(vendor.id, productName, Number(price)); setProductName(""); setPrice(""); setShowProduct(false); toast.success("Ürün eklendi."); }
    catch (error) { toast.error(errorText(error, "Ürün eklenemedi.")); }
    setBusy(false);
  }

  function beginSelling() {
    if (!navigator.geolocation) {
      toast.error("Cihazın konum paylaşımını desteklemiyor.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition((position) => {
      void startSelling(vendor, { lat: position.coords.latitude, lng: position.coords.longitude }, locationLabel)
        .then(() => toast.success("Satışa başladın; konumun haritada görünüyor."))
        .catch((error: unknown) => toast.error(errorText(error, "Satış başlatılamadı.")))
        .finally(() => setBusy(false));
    }, () => { toast.error("Satışa başlamak için konum izni vermelisin."); setBusy(false); }, { enableHighAccuracy: true, timeout: 12000 });
  }

  return <main className="mx-auto max-w-7xl px-5 py-8 md:px-8">
    <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="eyebrow text-primary">Satıcı paneli</p><h1 className="display-title mt-3 text-4xl md:text-5xl">{vendor.ad}</h1><p className="mt-3 flex flex-wrap items-center gap-2 text-muted-foreground">{categoryLabel(vendor.urun)} · {vendor.satisModeli === "fixed" ? "Sabit nokta" : "Gezici satıcı"}{vendor.izinOnay && <span className="badge badge-live"><BadgeCheck className="h-3.5 w-3.5" /> Belediye izinli</span>}</p></div><div className="flex flex-wrap items-center gap-2"><label className="button-ghost cursor-pointer"><img src={tablaImage(vendor.gorsel ?? null, vendor.urun)} alt="" className="h-7 w-7 rounded-full object-cover" /><Camera className="h-4 w-4" /> Fotoğrafı değiştir<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => void changeImage(event.target.files?.[0])} /></label><Link to="/vendor/$vendorId" params={{ vendorId: vendor.id }} className="button-secondary">Tezgâhımı görüntüle</Link></div></div>
    <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="grid content-start gap-6">
        <section className="panel overflow-hidden">
          <div className="bg-foreground p-6 text-background"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center"><div><span className="badge !bg-background/10 !text-background"><Radio className="h-3.5 w-3.5" />{session?.status === "active" ? "Haritada canlısın" : session?.status === "paused" ? "Satış molada" : "Şu an çevrimdışısın"}</span><h2 className="mt-4 font-display text-3xl font-semibold">{session ? session.location_label ?? "Konum paylaşılıyor" : "Bugün tezgâhını aç."}</h2>{session && <p className="mt-2 text-sm text-background/70">{relativeTime(session.updated_at)}</p>}</div><div className="flex flex-wrap gap-2">{session ? <><button className="button-secondary" disabled={busy} onClick={() => void run(() => setSellingStatus(vendor, session.status === "active" ? "paused" : "active"), "Satış durumu güncellenemedi.")}>{session.status === "active" ? <CirclePause className="h-4 w-4" /> : <CirclePlay className="h-4 w-4" />}{session.status === "active" ? "Mola ver" : "Devam et"}</button><button className="button-primary" disabled={busy} onClick={() => void run(() => setSellingStatus(vendor, "ended"), "Satış durumu güncellenemedi.")}>Satışı bitir</button></> : <button className="button-primary" disabled={busy} onClick={beginSelling}><MapPin className="h-4 w-4" /> Satışa başla</button>}{vendor.kartKabul && <Link to="/satici/odeme-demo" className="button-ghost !text-background hover:!bg-background/10"><Nfc className="h-4 w-4" /> Kartla ödeme al (demo)</Link>}</div></div>{!session && <input className="field mt-5 !border-background/20 !bg-background/10 !text-background placeholder:!text-background/60" value={locationLabel} onChange={(event) => setLocationLabel(event.target.value)} placeholder="Bulunduğun yer: Örn. Beyazıt Meydanı" />}</div>
          <div className="p-5"><p className="text-xs leading-5 text-muted-foreground">Satışa başladığında cihazının o anki konumu kullanılır; yalnızca son konumun tutulur, konum geçmişi tutulmaz. Oturum, son sinyalden 3 saat sonra otomatik olarak haritadan kalkar.</p></div>
        </section>

        <section className="panel p-5 md:p-6"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><Package className="text-primary" /><h2 className="font-display text-2xl font-semibold">Ürünlerim</h2></div><button className="button-primary !min-h-10" onClick={() => setShowProduct(!showProduct)}><Plus className="h-4 w-4" /> Ürün ekle</button></div>
          {showProduct && <form onSubmit={(event) => void submitProduct(event)} className="mt-5 grid gap-3 rounded-2xl bg-secondary p-4 sm:grid-cols-[1fr_140px_auto]"><input className="field" required value={productName} onChange={(event) => setProductName(event.target.value)} placeholder="Ürün adı" /><input className="field" required type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Fiyat ₺" /><button className="button-primary" disabled={busy}>Ekle</button></form>}
          <div className="mt-5 grid gap-3">{products.map((product) => <div key={product.id} className="flex items-center gap-3 rounded-2xl border border-border p-4"><div className="min-w-0 flex-1"><p className="font-semibold">{product.ad}</p><p className="mt-1 text-sm text-primary">{formatPrice(product.fiyat)}</p></div><button className={product.mevcut !== false ? "badge badge-live" : "badge"} onClick={() => { void setProductAvailability(vendor.id, product.id, product.mevcut === false).catch(() => toast.error("Ürün durumu güncellenemedi.")); }}>{product.mevcut !== false ? "Mevcut" : "Tükendi"}</button><button className="button-ghost !min-h-9 !px-2" aria-label={`${product.ad} ürününü sil`} onClick={() => { if (window.confirm(`${product.ad} silinsin mi?`)) void deleteProduct(vendor.id, product.id).catch(() => toast.error("Ürün silinemedi.")); }}><Trash2 className="h-4 w-4" /></button></div>)}{products.length === 0 && <div className="empty-state">İlk ürününü ve fiyatını ekle.</div>}</div>
        </section>

        <section className="panel p-5 md:p-6"><div className="flex items-center gap-2"><Hand className="text-primary" /><div><p className="eyebrow text-muted-foreground">Son 24 saat</p><h2 className="font-display text-2xl font-semibold">Komşular ne arıyor?</h2></div></div><div className="mt-5 grid gap-3">{demands.slice(0, 12).map((demand) => <div key={`${demand.product_category}-${demand.product_name}-${demand.approximate_area}-${demand.preferred_time}`} className="rounded-2xl border border-border p-4"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><p className="font-semibold">{demand.total_quantity} adet {demand.product_name}</p><p className="mt-1 text-xs text-muted-foreground">{demand.approximate_area} · {timeLabel(demand.preferred_time)} · {demand.request_count} kişi</p></div><button className="button-secondary !min-h-9" disabled={busy} onClick={() => void run(async () => { const result = await expressInterest(vendor, demand.product_category, demand.approximate_area, recentDemands ?? []); if (result.created) toast.success("İlgin müşteriye bildirildi."); else toast.success("Bu taleple zaten ilgilenildi."); }, "İlgin satıcıya iletilemedi.")}><Check className="h-4 w-4" /> İlgileniyorum</button></div></div>)}{recentDemands !== undefined && demands.length === 0 && <div className="empty-state">Şu an açık müşteri talebi yok.</div>}</div></section>
      </div>

      <aside className="grid content-start gap-6">
        <PermitCard vendor={vendor} />
        <DiscountCard vendor={vendor} live={session !== null} />
        <CardPaymentCard vendor={vendor} />
        <section className="panel p-5"><div className="flex items-center gap-2"><Bell /><h2 className="font-display text-xl font-semibold">Bildirimler</h2></div><div className="mt-4 grid gap-3">{(notifications ?? []).slice(0, 8).map((notification) => <div key={notification.id} className={`rounded-xl p-3 text-sm leading-5 ${notification.okundu ? "bg-secondary text-muted-foreground" : "bg-accent text-accent-foreground"}`}>{notification.mesaj}</div>)}{notifications?.length === 0 && <p className="text-sm text-muted-foreground">Yeni talepler ve favori bildirimleri burada görünür.</p>}</div></section>
      </aside>
    </div>
  </main>;
}
