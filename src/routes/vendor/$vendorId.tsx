import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, Clock3, CreditCard, Heart, MapPin, Navigation, Package, Percent, QrCode, Star } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/app-header";
import { toggleFavorite, upsertReview } from "@/lib/tabla-data";
import { categoryLabel, formatPrice, relativeTime } from "@/lib/tabla";
import { tablaImage } from "@/lib/tabla-assets";
import { useAuth } from "@/hooks/use-auth";
import { useFavoriteIds, useProfile, useVendorDetail } from "@/hooks/use-tabla";

export const Route = createFileRoute("/vendor/$vendorId")({
  head: () => ({ meta: [
    { title: "Satıcı tezgâhını keşfet | Tabla" },
    { name: "description", content: "Satıcının canlı konumunu, güncel ürünlerini, fiyatlarını ve müşteri değerlendirmelerini incele." },
    { property: "og:title", content: "Tabla satıcı tezgâhı" },
    { property: "og:description", content: "Canlı konum, güncel ürünler ve gerçek değerlendirmeler tek sayfada." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: VendorPage,
});

function FavoriteButton({ vendorId }: { vendorId: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const favorites = useFavoriteIds(user?.id);
  const [busy, setBusy] = useState(false);
  const favorite = favorites?.some((item) => item.id === vendorId) ?? false;
  async function toggle() {
    if (!user) return navigate({ to: "/auth" });
    setBusy(true);
    try {
      await toggleFavorite(vendorId, !favorite);
      toast.success(favorite ? "Favorilerden çıkarıldı." : "Favorilerine eklendi.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "İşlem tamamlanamadı."); }
    setBusy(false);
  }
  return <button type="button" className={favorite ? "button-primary" : "button-secondary"} disabled={busy} onClick={() => void toggle()}><Heart className={`h-4 w-4 ${favorite ? "fill-current" : ""}`} /> {favorite ? "Favorilerde" : "Favorilere ekle"}</button>;
}

function VendorPage() {
  const { vendorId } = Route.useParams();
  const vendor = useVendorDetail(vendorId);
  const { user } = useAuth();
  const profile = useProfile(user?.id);
  const navigate = useNavigate();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [qr, setQr] = useState<string | null>(null);

  if (vendor === undefined) return <div className="min-h-screen"><AppHeader /><div className="empty-state mx-auto mt-20 max-w-lg">Satıcı bilgileri yükleniyor…</div></div>;
  if (!vendor) return <div className="min-h-screen"><AppHeader /><div className="empty-state mx-auto mt-20 max-w-lg">Bu satıcı bulunamadı veya şu anda görünmüyor.<Link to="/" className="button-primary mt-5">Haritaya dön</Link></div></div>;
  const session = vendor.active_session;

  async function submitReview(event: FormEvent) {
    event.preventDefault();
    if (!user) return navigate({ to: "/auth" });
    setReviewBusy(true);
    try {
      await upsertReview(vendorId, rating, comment, profile?.ad ?? user.displayName ?? "Misafir");
      setComment("");
      toast.success("Değerlendirmen yayınlandı.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Değerlendirme kaydedilemedi."); }
    setReviewBusy(false);
  }

  async function showQr() {
    const QRCode = await import("qrcode");
    setQr(await QRCode.toDataURL(window.location.href, { width: 320, margin: 2 }));
  }

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-5 py-6 md:px-8 md:py-10">
        <Link to="/" className="button-ghost -ml-3 mb-5"><ArrowLeft className="h-4 w-4" /> Tüm satıcılar</Link>
        <section className="panel overflow-hidden">
          <div className="grid md:grid-cols-[0.9fr_1.1fr]">
            <div className="relative min-h-[320px] md:min-h-[450px]"><img src={tablaImage(vendor.image_url, vendor.category)} alt={vendor.business_name} className="image-cover" /><span className="badge absolute left-5 top-5">{categoryLabel(vendor.category)}</span></div>
            <div className="flex flex-col justify-center p-6 md:p-10">
              <div className="flex flex-wrap items-center gap-2">
                {session ? <span className={session.status === "active" ? "badge badge-live" : "badge badge-warm"}><span className="status-dot" data-paused={session.status === "paused"} />{session.status === "active" ? "Şu an satışta" : "Şu an molada"}</span> : <span className="badge">Şu an çevrimdışı</span>}
                {vendor.permit_approved && <span className="badge badge-live"><BadgeCheck className="h-3.5 w-3.5" /> Belediye izinli</span>}
                {vendor.is_demo && <span className="badge">Demo satıcı</span>}
              </div>
              <h1 className="display-title mt-5 text-4xl md:text-5xl">{vendor.business_name}</h1>
              <p className="mt-4 leading-7 text-muted-foreground">{vendor.description}</p>
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <span className="flex items-center gap-1.5"><Star className="h-4 w-4 text-sun" /><strong>{vendor.average_rating?.toFixed(1) ?? "Yeni"}</strong><span className="text-muted-foreground">({vendor.review_count} değerlendirme)</span></span>
                {vendor.working_hours && <span className="flex items-center gap-1.5 text-muted-foreground"><Clock3 className="h-4 w-4" />{vendor.working_hours}</span>}
                {vendor.card_accepted && <span className="flex items-center gap-1.5 text-muted-foreground"><CreditCard className="h-4 w-4" />Temassız ödeme kabul eder</span>}
              </div>
              {vendor.permit_no && <p className="mt-3 text-xs text-muted-foreground">İzin no: ···{vendor.permit_no.slice(-4)}</p>}
              {vendor.discount && <div className="mt-6 rounded-2xl bg-accent p-4 text-accent-foreground"><p className="flex items-center gap-2 text-sm font-semibold"><Percent className="h-4 w-4 text-primary" />Gün sonu indirimi: {vendor.discount.text}</p><p className="mt-1 text-xs opacity-80">{[vendor.discount.price, vendor.discount.remaining ? `${vendor.discount.remaining} adet kaldı` : null].filter(Boolean).join(" · ") || "Satıcı tezgâhta duyurdu"}</p></div>}
              {session && <div className="mt-6 rounded-2xl bg-secondary p-4"><p className="flex items-center gap-2 text-sm font-semibold"><MapPin className="h-4 w-4 text-primary" />{session.location_label ?? "Canlı konum"}</p><p className="mt-1 text-xs text-muted-foreground">{relativeTime(session.updated_at)} · Konum satıcı tarafından paylaşılır</p><a className="button-dark mt-4 !min-h-10" href={`https://www.google.com/maps/dir/?api=1&destination=${session.latitude},${session.longitude}`} target="_blank" rel="noreferrer"><Navigation className="h-4 w-4" /> Yol tarifi al</a></div>}
              <div className="mt-6 flex flex-wrap gap-3"><FavoriteButton vendorId={vendor.id} /><button className="button-secondary" onClick={() => void showQr()}><QrCode className="h-4 w-4" /> Tezgâhı paylaş</button></div>
            </div>
          </div>
        </section>
        {qr && <div className="panel fixed bottom-5 right-5 z-[1000] p-4 text-center"><button className="absolute right-2 top-2 text-xs" onClick={() => setQr(null)}>Kapat</button><img src={qr} alt="Bu satıcı sayfasının QR kodu" className="mx-auto w-44" /><p className="mt-2 text-xs text-muted-foreground">Okut, tezgâhı aç.</p></div>}

        <div className="mt-10 grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <section>
            <div className="mb-5 flex items-center gap-3"><Package className="text-primary" /><div><p className="eyebrow text-muted-foreground">Tezgâhtaki ürünler</p><h2 className="font-display text-2xl font-semibold">Bugün ne var?</h2></div></div>
            <div className="grid gap-4 sm:grid-cols-2">
              {vendor.products.map((product) => <article key={product.id} className="panel overflow-hidden !rounded-2xl">
                {product.image_url && <div className="h-40"><img src={tablaImage(product.image_url)} alt={product.name} className="image-cover" loading="lazy" /></div>}
                <div className="p-4"><div className="flex items-start justify-between gap-3"><h3 className="font-display text-lg font-semibold">{product.name}</h3><span className="whitespace-nowrap font-display text-lg font-bold text-primary">{formatPrice(product.price)}</span></div><span className={`badge mt-3 ${product.is_available ? "badge-live" : ""}`}>{product.is_available ? "Bugün mevcut" : "Bugün tükendi"}</span></div>
              </article>)}
            </div>
          </section>
          <section>
            <p className="eyebrow text-muted-foreground">Komşular ne diyor?</p><h2 className="mt-1 font-display text-2xl font-semibold">Değerlendirmeler</h2>
            <form onSubmit={(event) => void submitReview(event)} className="panel mt-5 p-5">
              <p className="text-sm font-semibold">Deneyimini paylaş</p>
              <div className="mt-3 flex gap-1" aria-label="Puan seç">{[1,2,3,4,5].map((value) => <button type="button" key={value} aria-label={`${value} yıldız`} onClick={() => setRating(value)}><Star className={`h-6 w-6 ${value <= rating ? "fill-sun text-sun" : "text-border"}`} /></button>)}</div>
              <textarea className="field mt-4 min-h-24" maxLength={300} value={comment} onChange={(event) => setComment(event.target.value)} placeholder={user ? "Birkaç cümleyle anlat…" : "Yorum yazmak için giriş yapmalısın"} />
              <button className="button-primary mt-3 w-full" disabled={reviewBusy}>{user ? "Değerlendirmeyi gönder" : "Giriş yap ve değerlendir"}</button>
            </form>
            <div className="mt-5 grid gap-3">{vendor.reviews.map((review) => <article key={review.id} className="rounded-2xl border border-border bg-card p-4"><div className="flex items-center justify-between"><p className="text-sm font-semibold">{review.author_name}</p><span className="flex gap-0.5">{Array.from({ length: review.rating }).map((_, index) => <Star key={index} className="h-3.5 w-3.5 fill-sun text-sun" />)}</span></div>{review.comment && <p className="mt-2 text-sm leading-6 text-muted-foreground">{review.comment}</p>}</article>)}</div>
          </section>
        </div>
      </main>
    </div>
  );
}
