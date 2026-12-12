import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Check, CirclePause, CirclePlay, FileUp, Hand, MapPin, Package, Plus, Radio, Store, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/app-header";
import { vendorDashboardQuery } from "@/lib/private-queries";
import { addProduct, createVendor, deleteProduct, expressInterest, savePermitDocument, setProductAvailability, setSellingStatus, startSelling } from "@/lib/vendor.functions";
import { CATEGORY_OPTIONS, categoryLabel, formatPrice, relativeTime, timeLabel } from "@/lib/tabla";
import { useAuth } from "@/hooks/use-auth";
import { usePrivateRealtime } from "@/hooks/use-private-realtime";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/vendor-dashboard")({
  head: () => ({ meta: [
    { title: "Satıcı paneli | Tabla" },
    { name: "description", content: "Tabla satıcı profilini, ürünlerini, canlı satış konumunu ve müşteri taleplerini yönet." },
    { property: "og:title", content: "Tabla satıcı paneli" },
    { property: "og:description", content: "Tezgâhını haritaya taşı, ürünlerini ve canlı satışını yönet." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(vendorDashboardQuery),
  component: VendorDashboardPage,
});

function VendorOnboarding() {
  const createFn = useServerFn(createVendor);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await createFn({ data: {
        businessName: String(form.get("businessName")),
        category: String(form.get("category")) as "simit",
        description: String(form.get("description")),
        sellingModel: String(form.get("sellingModel")) as "fixed",
        workingHours: String(form.get("workingHours")),
      } });
      await queryClient.invalidateQueries({ queryKey: ["vendor-dashboard"] });
      toast.success("Satıcı profilin hazır. Şimdi ürünlerini ekleyebilirsin.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Satıcı profili oluşturulamadı."); }
    setBusy(false);
  }
  return <div className="mx-auto max-w-3xl px-5 py-12"><div className="panel p-6 md:p-10"><span className="grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground"><Store /></span><p className="eyebrow mt-6 text-primary">Kendi tablanı haritaya taşı</p><h1 className="display-title mt-3 text-4xl md:text-5xl">Tezgâhını komşularınla buluştur.</h1><p className="mt-4 leading-7 text-muted-foreground">Satıcı profilini oluştur, ürünlerini ekle ve satışa başladığında konumunu komşularınla paylaş.</p><form onSubmit={(event) => void submit(event)} className="mt-8 grid gap-5 sm:grid-cols-2"><label><span className="field-label">İşletme veya tezgâh adı</span><input name="businessName" className="field" required minLength={2} maxLength={60} placeholder="Örn. Ayşe'nin Çay Arabası" /></label><label><span className="field-label">Kategori</span><select name="category" className="field">{CATEGORY_OPTIONS.filter((item) => item.value !== "all").map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label className="sm:col-span-2"><span className="field-label">Kısa tanıtım</span><textarea name="description" className="field min-h-24" maxLength={300} placeholder="Ne satıyorsun, komşuların seni nereden tanıyor?" /></label><label><span className="field-label">Satış şekli</span><select name="sellingModel" className="field"><option value="fixed">Sabit nokta</option><option value="mobile">Gezici satıcı</option></select></label><label><span className="field-label">Çalışma saatleri</span><input name="workingHours" className="field" maxLength={60} placeholder="Örn. 08:00 – 20:00" /></label><button className="button-primary sm:col-span-2" disabled={busy}>Satıcı profilimi oluştur</button></form></div></div>;
}

function VendorDashboardPage() {
  const { data } = useSuspenseQuery(vendorDashboardQuery);
  const { user } = useAuth();
  usePrivateRealtime(user?.id, "vendor-dashboard");
  if (!data.vendor) return <div className="min-h-screen"><AppHeader /><VendorOnboarding /></div>;
  return <div className="min-h-screen"><AppHeader /><VendorWorkspace key={data.vendor.id} /></div>;
}

function VendorWorkspace() {
  const { data } = useSuspenseQuery(vendorDashboardQuery);
  const vendor = data.vendor!;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const addFn = useServerFn(addProduct);
  const availabilityFn = useServerFn(setProductAvailability);
  const deleteFn = useServerFn(deleteProduct);
  const startFn = useServerFn(startSelling);
  const statusFn = useServerFn(setSellingStatus);
  const interestFn = useServerFn(expressInterest);
  const permitFn = useServerFn(savePermitDocument);
  const [showProduct, setShowProduct] = useState(false);
  const [productName, setProductName] = useState("");
  const [price, setPrice] = useState("");
  const [locationLabel, setLocationLabel] = useState(data.session?.location_label ?? "");
  const [busy, setBusy] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["vendor-dashboard"] });

  async function submitProduct(event: FormEvent) {
    event.preventDefault(); setBusy(true);
    try { await addFn({ data: { vendorId: vendor.id, name: productName, price: Number(price) } }); setProductName(""); setPrice(""); setShowProduct(false); await refresh(); toast.success("Ürün eklendi."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Ürün eklenemedi."); }
    setBusy(false);
  }

  function beginSelling() {
    if (!navigator.geolocation) {
      toast.error("Cihazın konum paylaşımını desteklemiyor.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition((position) => {
      void startFn({ data: { latitude: position.coords.latitude, longitude: position.coords.longitude, label: locationLabel } }).then(refresh).then(() => toast.success("Satışa başladın; konumun haritada görünüyor.")).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Satış başlatılamadı.")).finally(() => setBusy(false));
    }, () => { toast.error("Satışa başlamak için konum izni vermelisin."); setBusy(false); }, { enableHighAccuracy: true, timeout: 12000 });
  }

  async function uploadPermit(file: File | undefined) {
    if (!file || !user) return;
    setBusy(true);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = `${user.id}/${Date.now()}-${safeName}`;
    const { error } = await supabase.storage.from("permit-docs").upload(path, file, { upsert: false });
    if (error) toast.error("Belge yüklenemedi. Dosya türünü ve boyutunu kontrol et.");
    else { await permitFn({ data: { vendorId: vendor.id, documentPath: path } }); await refresh(); toast.success("İzin belgen incelemeye gönderildi."); }
    setBusy(false);
  }

  return <main className="mx-auto max-w-7xl px-5 py-8 md:px-8">
    <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="eyebrow text-primary">Satıcı paneli</p><h1 className="display-title mt-3 text-4xl md:text-5xl">{vendor.business_name}</h1><p className="mt-3 text-muted-foreground">{categoryLabel(vendor.category)} · {vendor.selling_model === "mobile" ? "Gezici satıcı" : "Sabit nokta"}</p></div><Link to="/vendor/$vendorId" params={{ vendorId: vendor.id }} className="button-secondary">Tezgâhımı görüntüle</Link></div>
    <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="grid content-start gap-6">
        <section className="panel overflow-hidden">
          <div className="bg-foreground p-6 text-background"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center"><div><span className={data.session?.status === "active" ? "badge badge-live" : "badge"}><Radio className="h-3.5 w-3.5" />{data.session?.status === "active" ? "Haritada canlısın" : data.session?.status === "paused" ? "Satış molada" : "Şu an çevrimdışısın"}</span><h2 className="mt-4 font-display text-3xl font-semibold">{data.session ? data.session.location_label ?? "Konum paylaşılıyor" : "Bugün tezgâhını aç."}</h2>{data.session && <p className="mt-2 text-sm text-background/70">{relativeTime(data.session.updated_at)}</p>}</div><div className="flex flex-wrap gap-2">{data.session ? <><button className="button-secondary" disabled={busy} onClick={() => { void statusFn({ data: { status: data.session?.status === "active" ? "paused" : "active" } }).then(refresh); }}>{data.session.status === "active" ? <CirclePause className="h-4 w-4" /> : <CirclePlay className="h-4 w-4" />}{data.session.status === "active" ? "Mola ver" : "Devam et"}</button><button className="button-primary" disabled={busy} onClick={() => { void statusFn({ data: { status: "ended" } }).then(refresh); }}>Satışı bitir</button></> : <button className="button-primary" disabled={busy} onClick={beginSelling}><MapPin className="h-4 w-4" /> Satışa başla</button>}</div></div>{!data.session && <input className="field mt-5 !border-background/20 !bg-background/10 !text-background placeholder:!text-background/60" value={locationLabel} onChange={(event) => setLocationLabel(event.target.value)} placeholder="Bulunduğun yer: Örn. Beyazıt Meydanı" />}</div>
          <div className="p-5"><p className="text-xs leading-5 text-muted-foreground">Satışa başladığında cihazının o anki konumu kullanılır. Oturum, güvenlik için belirlenen süre sonunda otomatik olarak haritadan kalkar.</p></div>
        </section>

        <section className="panel p-5 md:p-6"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><Package className="text-primary" /><h2 className="font-display text-2xl font-semibold">Ürünlerim</h2></div><button className="button-primary !min-h-10" onClick={() => setShowProduct(!showProduct)}><Plus className="h-4 w-4" /> Ürün ekle</button></div>
          {showProduct && <form onSubmit={(event) => void submitProduct(event)} className="mt-5 grid gap-3 rounded-2xl bg-secondary p-4 sm:grid-cols-[1fr_140px_auto]"><input className="field" required value={productName} onChange={(event) => setProductName(event.target.value)} placeholder="Ürün adı" /><input className="field" required type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Fiyat ₺" /><button className="button-primary" disabled={busy}>Ekle</button></form>}
          <div className="mt-5 grid gap-3">{data.products?.map((product) => <div key={product.id} className="flex items-center gap-3 rounded-2xl border border-border p-4"><div className="min-w-0 flex-1"><p className="font-semibold">{product.name}</p><p className="mt-1 text-sm text-primary">{formatPrice(product.price)}</p></div><button className={product.is_available ? "badge badge-live" : "badge"} onClick={() => { void availabilityFn({ data: { productId: product.id, available: !product.is_available } }).then(refresh); }}>{product.is_available ? "Mevcut" : "Tükendi"}</button><button className="button-ghost !min-h-9 !px-2" aria-label={`${product.name} ürününü sil`} onClick={() => { if (window.confirm(`${product.name} silinsin mi?`)) void deleteFn({ data: { productId: product.id } }).then(refresh); }}><Trash2 className="h-4 w-4" /></button></div>)}{data.products?.length === 0 && <div className="empty-state">İlk ürününü ve fiyatını ekle.</div>}</div>
        </section>

        <section className="panel p-5 md:p-6"><div className="flex items-center gap-2"><Hand className="text-primary" /><div><p className="eyebrow text-muted-foreground">Son 24 saat</p><h2 className="font-display text-2xl font-semibold">Komşular ne arıyor?</h2></div></div><div className="mt-5 grid gap-3">{data.demands?.slice(0, 12).map((demand, index) => <div key={`${demand.product_category}-${demand.approximate_area}-${demand.preferred_time}-${index}`} className="rounded-2xl border border-border p-4"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><p className="font-semibold">{demand.total_quantity} adet {demand.product_name}</p><p className="mt-1 text-xs text-muted-foreground">{demand.approximate_area} · {timeLabel(demand.preferred_time)} · {demand.request_count} kişi</p></div><button className="button-secondary !min-h-9" onClick={() => { void interestFn({ data: { category: demand.product_category, area: demand.approximate_area } }).then((result) => toast.success(result.created ? "İlgin müşteriye bildirildi." : "Bu taleple zaten ilgilendin.")); }}><Check className="h-4 w-4" /> İlgileniyorum</button></div></div>)}{data.demands?.length === 0 && <div className="empty-state">Şu an açık müşteri talebi yok.</div>}</div></section>
      </div>

      <aside className="grid content-start gap-6">
        <section className="panel p-5"><p className="eyebrow text-muted-foreground">Satış izni</p><h2 className="mt-2 font-display text-xl font-semibold">{data.permit?.area_label ?? "Satış alanı ve belge"}</h2><span className={`badge mt-3 ${data.permit?.permit_status === "reviewed" ? "badge-live" : "badge-warm"}`}>{data.permit?.permit_status === "pending" ? "İncelemede" : data.permit?.permit_status === "reviewed" ? "İncelendi" : data.permit?.permit_status === "rejected" ? "Tekrar belge gerekli" : "Belge eklenmedi"}</span><p className="mt-4 text-sm leading-6 text-muted-foreground">Varsa belediye izin belgeni yükle. Belge yalnızca kendi hesabın ve yetkili inceleme için saklanır.</p><label className="button-secondary mt-5 w-full cursor-pointer"><FileUp className="h-4 w-4" />{busy ? "Yükleniyor…" : "İzin belgesi yükle"}<input type="file" className="hidden" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy} onChange={(event) => void uploadPermit(event.target.files?.[0])} /></label></section>
        <section className="panel p-5"><div className="flex items-center gap-2"><Bell /><h2 className="font-display text-xl font-semibold">Bildirimler</h2></div><div className="mt-4 grid gap-3">{data.notifications?.slice(0, 8).map((notification) => <div key={notification.id} className={`rounded-xl p-3 text-sm leading-5 ${notification.is_read ? "bg-secondary text-muted-foreground" : "bg-accent text-accent-foreground"}`}>{notification.message}</div>)}{data.notifications?.length === 0 && <p className="text-sm text-muted-foreground">Yeni talepler ve favori bildirimleri burada görünür.</p>}</div></section>
      </aside>
    </div>
  </main>;
}
