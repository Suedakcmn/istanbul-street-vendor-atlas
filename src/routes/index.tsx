import { lazy, Suspense, useMemo, useState } from "react";
import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { MapPin, Search, SlidersHorizontal } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { VendorCard } from "@/components/vendor-card";
import { publicVendorsQuery } from "@/lib/queries";
import { CATEGORY_OPTIONS } from "@/lib/tabla";
import { usePublicRealtime } from "@/hooks/use-public-realtime";

const TablaMap = lazy(() => import("@/components/tabla-map"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tabla — İstanbul'da sokak lezzetleri canlı haritada" },
      { name: "description", content: "Simitçiden kestaneciye, çay arabasından çiçekçiye yakınınızdaki sokak satıcılarını canlı konumlarıyla keşfedin." },
      { property: "og:title", content: "Tabla — Sokağın lezzeti, şu an haritada" },
      { property: "og:description", content: "İstanbul sokaklarının tanıdık yüzlerini ve taze lezzetlerini canlı haritada bulun." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(publicVendorsQuery),
  component: Index,
});

function MapFallback() {
  return <div className="grid h-full min-h-[420px] place-items-center bg-secondary"><span className="badge"><MapPin className="h-4 w-4" /> Harita hazırlanıyor…</span></div>;
}

function Index() {
  const { data: vendors } = useSuspenseQuery(publicVendorsQuery);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  usePublicRealtime();

  const filtered = useMemo(() => vendors.filter((vendor) => {
    const matchesCategory = category === "all" || vendor.category === category;
    const text = `${vendor.business_name} ${vendor.description} ${vendor.active_session?.location_label ?? ""}`.toLocaleLowerCase("tr-TR");
    return matchesCategory && text.includes(query.trim().toLocaleLowerCase("tr-TR"));
  }), [category, query, vendors]);
  const liveCount = vendors.filter((vendor) => vendor.active_session?.status === "active").length;

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-[1480px] px-5 py-7 md:px-8 md:py-10">
        <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(400px,0.92fr)] xl:gap-10">
          <section className="min-w-0">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 text-primary">
                <span className="h-px w-8 bg-primary" />
                <p className="eyebrow">İstanbul'un sokaklarında</p>
              </div>
              <h1 className="display-title mt-5 text-[clamp(2.9rem,5.2vw,5rem)]">Sokağın lezzeti,<br /><span className="text-primary">şu an haritada.</span></h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground md:text-lg">Tanıdığın simitçi, köşedeki kestaneci, sıcak bir bardak çay. Nerede olduklarını tahmin etme; canlı konumlarını gör, tezgâhlarına uğra.</p>
            </div>

            <div className="relative mt-7">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} className="field !min-h-14 !rounded-full !pl-12 !pr-32 shadow-soft" placeholder="Satıcı, lezzet ya da semt ara…" aria-label="Satıcı veya semt ara" />
              <span className="badge badge-live absolute right-3 top-1/2 hidden -translate-y-1/2 sm:inline-flex"><span className="status-dot animate-pulse-soft" /> {liveCount} satıcı açık</span>
            </div>

            <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-2" aria-label="Kategoriler">
              <span className="mr-1 hidden shrink-0 items-center gap-1 text-xs text-muted-foreground sm:flex"><SlidersHorizontal className="h-4 w-4" /> Filtrele</span>
              {CATEGORY_OPTIONS.map((item) => (
                <button key={item.value} type="button" className="chip" data-active={category === item.value} onClick={() => setCategory(item.value)}>{item.short}</button>
              ))}
            </div>

            <div className="mb-4 mt-5 flex items-end justify-between">
              <div>
                <p className="eyebrow text-muted-foreground">Yakındaki tablalar</p>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">{filtered.length} satıcı seni bekliyor</h2>
              </div>
              <span className="hidden text-xs text-muted-foreground sm:block">Canlı konumlar otomatik yenilenir</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
              {filtered.map((vendor) => <VendorCard key={vendor.id} vendor={vendor} selected={selectedId === vendor.id} onSelect={() => setSelectedId(vendor.id)} />)}
            </div>
            {filtered.length === 0 && <div className="empty-state"><Search className="mx-auto mb-3 h-6 w-6" /><p className="font-medium text-foreground">Bu aramayla eşleşen satıcı yok.</p><button className="button-ghost mt-2" onClick={() => { setQuery(""); setCategory("all"); }}>Filtreleri temizle</button></div>}
          </section>

          <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
            <div className="map-shell relative h-[520px] lg:h-[calc(100vh-120px)] lg:min-h-[650px]">
              <ClientOnly fallback={<MapFallback />}>
                <Suspense fallback={<MapFallback />}><TablaMap vendors={filtered} selectedId={selectedId} onSelect={setSelectedId} /></Suspense>
              </ClientOnly>
              <div className="pointer-events-none absolute left-4 right-4 top-4 z-[500] flex items-start justify-between gap-3">
                <div className="panel pointer-events-auto flex items-center gap-3 !rounded-xl px-4 py-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground"><MapPin className="h-5 w-5" /></span>
                  <div><p className="text-xs text-muted-foreground">Canlı harita</p><p className="text-sm font-semibold">Beyazıt ve çevresi</p></div>
                </div>
                <span className="badge badge-live panel !rounded-xl px-3 py-2"><span className="status-dot animate-pulse-soft" /> CANLI</span>
              </div>
              <div className="panel pointer-events-none absolute bottom-5 left-5 right-5 z-[500] flex items-center justify-between gap-4 !rounded-xl px-4 py-3">
                <div><p className="text-xs text-muted-foreground">Haritadaki işaretler</p><p className="text-sm font-semibold">{filtered.filter((vendor) => vendor.active_session).length} satıcı konum paylaşıyor</p></div>
                <span className="text-xs text-muted-foreground">Bir işarete dokun</span>
              </div>
            </div>
            <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">Konumlar satıcıların kendi paylaşımıdır. Gitmeden önce satıcının satışta olduğundan emin ol.</p>
          </aside>
        </div>
      </main>
      <footer className="border-t border-border/80 py-8 text-center text-xs text-muted-foreground">Tabla · Sokak esnafını komşularıyla buluşturur.</footer>
    </div>
  );
}
