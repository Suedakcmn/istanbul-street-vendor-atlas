import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Bell, CheckCheck, Heart, LogOut, MapPin, Plus, Store, X } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/app-header";
import { cancelDemand, createDemand, markNotificationsRead, saveProfileName } from "@/lib/tabla-data";
import { CATEGORY_OPTIONS, categoryLabel, timeLabel } from "@/lib/tabla";
import { tablaImage } from "@/lib/tabla-assets";
import { useAuth } from "@/hooks/use-auth";
import { useFavoriteIds, useMyDemands, useNotifications, useProfile, usePublicVendors } from "@/hooks/use-tabla";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [
    { title: "Hesabım ve taleplerim | Tabla" },
    { name: "description", content: "Favori sokak satıcılarını, ürün taleplerini ve satıcı bildirimlerini tek yerden yönet." },
    { property: "og:title", content: "Tabla hesabım" },
    { property: "og:description", content: "Favorilerin, taleplerin ve bildirimlerin." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AccountPage,
});

function AccountPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const profile = useProfile(user?.id);
  const favoriteIds = useFavoriteIds(user?.id);
  const myDemands = useMyDemands(user?.id);
  const myNotifications = useNotifications(user?.id);
  const vendors = usePublicVendors();
  const profileName = profile?.ad ?? user?.displayName ?? user?.email?.split("@")[0] ?? "Misafir";
  const data = useMemo(() => ({
    profile: { display_name: profileName },
    favorites: (favoriteIds ?? [])
      .sort((a, b) => b.zaman - a.zaman)
      .map((favorite) => ({ id: favorite.id, vendor_id: favorite.id, vendors: vendors?.find((vendor) => vendor.id === favorite.id) ?? null })),
    demands: (myDemands ?? []).map((demand) => ({
      id: demand.id,
      product_category: demand.urun,
      product_name: demand.urunAdi || categoryLabel(demand.urun),
      quantity: demand.adet ?? 1,
      approximate_area: demand.konumMetni || demand.bolge,
      preferred_time: demand.zamanTercihi ?? "simdi",
      status: demand.durum ?? "open",
    })),
    notifications: (myNotifications ?? []).map((item) => ({ id: item.id, message: item.mesaj, is_read: item.okundu })),
  }), [favoriteIds, myDemands, myNotifications, profileName, vendors]);
  const [showForm, setShowForm] = useState(false);
  const [displayName, setDisplayName] = useState(profileName);
  useEffect(() => { if (profile?.ad) setDisplayName(profile.ad); }, [profile?.ad]);
  const [productName, setProductName] = useState("");
  const [category, setCategory] = useState("simit");
  const [quantity, setQuantity] = useState(1);
  const [area, setArea] = useState("");
  const [time, setTime] = useState("simdi");
  const [busy, setBusy] = useState(false);
  const unread = data.notifications.filter((item) => !item.is_read).length;
  async function submitDemand(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await createDemand({ category, productName, quantity, approximateArea: area, preferredTime: time });
      setProductName(""); setArea(""); setShowForm(false);
      toast.success("Talebin uygun satıcılara iletildi.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Talep oluşturulamadı."); }
    setBusy(false);
  }

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-5 py-8 md:px-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div><p className="eyebrow text-primary">Benim tablam</p><h1 className="display-title mt-3 text-4xl md:text-5xl">Merhaba, {data.profile.display_name}.</h1><p className="mt-3 text-muted-foreground">Takip ettiğin tezgâhlar ve aradığın lezzetler burada.</p></div>
          <div className="flex flex-wrap gap-2"><Link to="/vendor-dashboard" className="button-secondary"><Store className="h-4 w-4" /> Satıcı panelim</Link><button className="button-ghost" onClick={() => { void signOut().then(() => navigate({ to: "/" })); }}><LogOut className="h-4 w-4" /> Çıkış</button></div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="grid content-start gap-6">
            <section className="panel p-5 md:p-6">
              <div className="flex items-center justify-between gap-4"><div><p className="eyebrow text-muted-foreground">Aradığın lezzetler</p><h2 className="mt-1 font-display text-2xl font-semibold">Taleplerim</h2></div><button className="button-primary !min-h-10" onClick={() => setShowForm(!showForm)}>{showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{showForm ? "Kapat" : "Yeni talep"}</button></div>
              {showForm && <form onSubmit={(event) => void submitDemand(event)} className="mt-6 grid gap-4 rounded-2xl bg-secondary p-4 sm:grid-cols-2">
                <label><span className="field-label">Ne arıyorsun?</span><input className="field" required minLength={2} maxLength={40} value={productName} onChange={(event) => setProductName(event.target.value)} placeholder="Örn. Bardakta mısır" /></label>
                <label><span className="field-label">Kategori</span><select className="field" value={category} onChange={(event) => setCategory(event.target.value)}>{CATEGORY_OPTIONS.filter((item) => item.value !== "all").map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
                <label><span className="field-label">Kaç adet?</span><input className="field" type="number" min={1} max={50} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} /></label>
                <label><span className="field-label">Ne zaman?</span><select className="field" value={time} onChange={(event) => setTime(event.target.value)}><option value="simdi">Şimdi</option><option value="sabah">Sabah</option><option value="ogle">Öğle</option><option value="ikindi">İkindi</option><option value="aksam">Akşam</option></select></label>
                <label className="sm:col-span-2"><span className="field-label">Yaklaşık konum</span><input className="field" required minLength={2} maxLength={40} value={area} onChange={(event) => setArea(event.target.value)} placeholder="Örn. Beyazıt Meydanı" /></label>
                <button className="button-primary sm:col-span-2" disabled={busy}>Talebi satıcılara ilet</button>
                <p className="text-xs leading-5 text-muted-foreground sm:col-span-2">Talep oluşturmak satıcının geleceği anlamına gelmez. Gönderirken konumun bir kez istenir ve yaklaşık (~100 m) kaydedilir; izin vermezsen yazdığın semt kullanılır. Kişisel adres yazma.</p>
              </form>}
              <div className="mt-5 grid gap-3">{data.demands.map((demand) => <article key={demand.id} className="flex flex-col gap-3 rounded-2xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><span className={`badge ${demand.status === "open" ? "badge-live" : ""}`}>{demand.status === "open" ? "Açık" : "Kapatıldı"}</span><span className="text-xs text-muted-foreground">{categoryLabel(demand.product_category)}</span></div><h3 className="mt-2 font-display text-lg font-semibold">{demand.quantity} adet {demand.product_name}</h3><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{demand.approximate_area} · {timeLabel(demand.preferred_time)}</p></div>{demand.status === "open" && <button className="button-ghost !min-h-9 !px-3" onClick={() => { void cancelDemand(demand.id).then(() => toast.success("Talep kapatıldı.")).catch(() => toast.error("Talep kapatılamadı.")); }}>Talebi kapat</button>}</article>)}{data.demands.length === 0 && <div className="empty-state">Henüz bir talebin yok. Aradığın lezzeti satıcılara bildir.</div>}</div>
            </section>

            <section className="panel p-5 md:p-6">
              <div className="flex items-center gap-2"><Heart className="text-primary" /><h2 className="font-display text-2xl font-semibold">Favori tezgâhlarım</h2></div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">{data.favorites.map((favorite) => { const vendor = favorite.vendors; return vendor && <Link key={favorite.id} to="/vendor/$vendorId" params={{ vendorId: favorite.vendor_id }} className="group flex items-center gap-3 rounded-2xl border border-border p-3 transition-colors hover:bg-secondary"><img src={tablaImage(vendor.image_url, vendor.category)} alt="" className="h-16 w-16 rounded-xl object-cover" /><div><h3 className="font-semibold">{vendor.business_name}</h3><p className="mt-1 text-xs text-muted-foreground">{categoryLabel(vendor.category)}</p></div></Link>; })}{data.favorites.length === 0 && <div className="empty-state sm:col-span-2">Henüz favori satıcın yok. Haritadan beğendiğin tezgâhları kaydet.</div>}</div>
            </section>
          </div>

          <aside className="grid content-start gap-6">
            <section className="panel p-5">
              <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Bell /><h2 className="font-display text-xl font-semibold">Bildirimler</h2>{unread > 0 && <span className="badge badge-warm">{unread} yeni</span>}</div>{unread > 0 && <button aria-label="Tümünü okundu işaretle" className="button-ghost !min-h-8 !px-2" onClick={() => { void markNotificationsRead(data.notifications.filter((item) => !item.is_read).map((item) => item.id)); }}><CheckCheck className="h-4 w-4" /></button>}</div>
              <div className="mt-4 grid gap-3">{data.notifications.slice(0, 8).map((notification) => <div key={notification.id} className={`rounded-xl p-3 text-sm leading-5 ${notification.is_read ? "bg-secondary text-muted-foreground" : "bg-accent text-accent-foreground"}`}>{notification.message}</div>)}{data.notifications.length === 0 && <p className="text-sm text-muted-foreground">Yeni bir bildirimin yok.</p>}</div>
            </section>
            <section className="panel p-5"><p className="eyebrow text-muted-foreground">Profil</p><form className="mt-4" onSubmit={(event) => { event.preventDefault(); void saveProfileName(displayName).then(() => toast.success("Profil güncellendi.")).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Profil güncellenemedi.")); }}><label><span className="field-label">Görünen ad</span><input className="field" value={displayName} maxLength={60} onChange={(event) => setDisplayName(event.target.value)} /></label><button className="button-secondary mt-3 w-full">Adı güncelle</button></form><p className="mt-4 truncate text-xs text-muted-foreground">{user?.email}</p></section>
          </aside>
        </div>
      </main>
    </div>
  );
}
