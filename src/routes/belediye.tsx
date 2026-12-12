// /belediye: satıcı izinlerini onaylama ve talep/arz izleme.
// PIN istemci tarafında kontrol edilir (hackathon kapsamı; README'de "bilinen sınır").
// Satıcıların konum geçmişi gösterilmez: veride zaten yalnızca son konum var.
import { lazy, Suspense, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import {
  Apple,
  BadgeCheck,
  Coffee,
  CookingPot,
  Donut,
  Flower2,
  LockKeyhole,
  MapPin,
  Nut,
  ShoppingBasket,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/app-header";
import { deleteSampleData, loadSampleData } from "@/lib/belediye-seed";
import {
  AKTIF_GUN_ESIGI,
  BOS_BOLGE_YARICAPI,
  CATEGORY_VALUES,
  DAY,
  ago,
  categoryShort,
  centerOf,
  distanceM,
  formatDistance,
  isActiveVendor,
  type LatLng,
} from "@/lib/tabla";
import { approvePermit, isOpen, type VendorDoc } from "@/lib/tabla-data";
import { useNow, useRecentDemands, useRecentDiscounts, useVendorDocs } from "@/hooks/use-tabla";

const BelediyeMap = lazy(() => import("@/components/belediye-map"));

const SESSION_KEY = "tabla.belediye";
const PIN = (import.meta.env as Record<string, string | undefined>)["VITE_BELEDIYE_PIN"]?.trim() ?? "";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  simit: Donut,
  kestane: Nut,
  misir: Wheat,
  sebze: Apple,
  sokak_lezzetleri: CookingPot,
  kahve_icecek: Coffee,
  cicek: Flower2,
  diger: ShoppingBasket,
};

export const Route = createFileRoute("/belediye")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Belediye paneli | Tabla" },
    { name: "description", content: "Seyyar satıcı izinlerini onayla, talep ve arzı canlı izle." },
    { name: "robots", content: "noindex" },
  ] }),
  component: BelediyePage,
});

function hasSession() {
  try { return typeof window !== "undefined" && window.sessionStorage.getItem(SESSION_KEY) === "1"; } catch { return false; }
}

function BelediyePage() {
  const [unlocked, setUnlocked] = useState(hasSession);
  return unlocked ? <Panel /> : <PinGate onUnlock={() => setUnlocked(true)} />;
}

function TopBar({ actions }: { actions?: ReactNode }) {
  return (
    <header className="relative z-40 border-b border-border/70 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex min-h-[76px] max-w-[1480px] flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 md:px-8">
        <Logo />
        <span className="h-6 w-px bg-border" aria-hidden />
        <span className="font-display text-lg font-semibold tracking-tight">Belediye paneli</span>
        {actions && <div className="-ml-3 flex w-full flex-wrap gap-1 sm:ml-auto sm:w-auto">{actions}</div>}
      </div>
    </header>
  );
}

function PinGate({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!PIN) return setError("PIN tanımlı değil.");
    if (pin.trim() !== PIN) return setError("PIN yanlış.");
    try { window.sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* oturum hatırlanamazsa yine de aç */ }
    onUnlock();
  }
  return (
    <div className="min-h-screen">
      <TopBar />
      <main className="mx-auto flex max-w-md flex-col px-5 py-16">
        <form onSubmit={submit} className="panel p-6 md:p-8">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground"><LockKeyhole className="h-5 w-5" /></span>
          <p className="eyebrow mt-6 text-primary">Yetkili girişi</p>
          <h1 className="display-title mt-3 text-4xl">Belediye paneli</h1>
          <label className="mt-6 block"><span className="field-label">PIN</span>
            <input className="field" type="password" inputMode="numeric" autoComplete="off" autoFocus required value={pin} onChange={(event) => { setPin(event.target.value); setError(""); }} />
          </label>
          <p className="mt-2 min-h-5 text-sm font-semibold text-destructive" role="alert">{error}</p>
          <button className="button-primary mt-2 w-full" type="submit">Giriş</button>
        </form>
      </main>
    </div>
  );
}

function Stat({ label, value, note, children }: { label: string; value: number | string; note?: string; children?: ReactNode }) {
  return (
    <div className="panel !rounded-2xl p-5">
      <p className="eyebrow text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-5xl font-bold tracking-tight">{value}</p>
      {note && <p className="mt-1 text-xs leading-5 text-muted-foreground">{note}</p>}
      {children}
    </div>
  );
}

function ProductCell({ category }: { category: string }) {
  const Icon = CATEGORY_ICONS[category] ?? ShoppingBasket;
  return <span className="inline-flex items-center gap-1.5"><Icon className="h-4 w-4 text-primary" />{categoryShort(category)}</span>;
}

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-4">
      <h2 className="font-display text-2xl font-semibold tracking-tight">{title}</h2>
      {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

const th = "px-3 py-3 text-left text-xs font-semibold text-muted-foreground sm:px-4";
const td = "border-t border-border px-3 py-3 align-middle sm:px-4";

function Panel() {
  const vendors = useVendorDocs();
  const demands = useRecentDemands();
  const discounts = useRecentDiscounts();
  const now = useNow(60_000);
  const [busy, setBusy] = useState<"load" | "delete" | null>(null);
  const [approving, setApproving] = useState<Set<string>>(() => new Set());
  const [fitKey, setFitKey] = useState(0);

  const view = useMemo(() => {
    const all = vendors ?? [];
    const open = all.filter((v) => isOpen(v, now));
    const demands24 = (demands ?? []).filter((t) => now - t.zaman < DAY);
    const discounts7 = (discounts ?? []).filter((d) => now - d.zaman < 7 * DAY);

    // Talep var, satıcı yok: (bölge, ürün) çiftleri; merkeze o üründen en yakın AÇIK satıcı 500 m'den uzaksa.
    const groups = new Map<string, typeof demands24>();
    demands24.forEach((t) => groups.set(`${t.bolge}|${t.urun}`, [...(groups.get(`${t.bolge}|${t.urun}`) ?? []), t]));
    const gaps = [...groups.values()]
      .map((list) => {
        const center: LatLng = centerOf(list);
        const nearest = open
          .filter((v) => v.urun === list[0]!.urun)
          .reduce((best, v) => Math.min(best, distanceM(center, { lat: v.lat!, lng: v.lng! })), Infinity);
        return { area: list[0]!.bolge, category: list[0]!.urun, count: list.length, nearest };
      })
      .filter((row) => row.nearest > BOS_BOLGE_YARICAPI)
      .sort((a, b) => b.count - a.count);

    const pending = all
      .filter((v) => v.izinOnay !== true)
      .sort((a, b) => (b.olusturma ?? 0) - (a.olusturma ?? 0));

    return {
      open,
      active: all.filter((v) => isActiveVendor(v.gunler)).length,
      demands24,
      discounts7,
      gaps,
      pending,
      points: demands24.map((t) => ({ id: t.id, lat: t.lat, lng: t.lng })),
    };
  }, [vendors, demands, discounts, now]);

  async function sample(kind: "load" | "delete") {
    setBusy(kind);
    try {
      if (kind === "load") {
        await loadSampleData();
        setFitKey((k) => k + 1);
        toast.success("Örnek veri yüklendi.");
      } else {
        const n = await deleteSampleData();
        toast.success(n ? `${n} örnek kayıt silindi.` : "Silinecek örnek veri yok.");
      }
    } catch (error) {
      console.error(error);
      toast.error("İşlem başarısız.");
    }
    setBusy(null);
  }

  async function approve(vendor: VendorDoc) {
    setApproving((set) => new Set(set).add(vendor.id));
    try {
      await approvePermit(vendor.id);
      toast.success("Onaylandı. “Belediye izinli” işareti göründü.");
    } catch (error) {
      console.error(error);
      toast.error("Onaylanamadı.");
    }
    setApproving((set) => { const next = new Set(set); next.delete(vendor.id); return next; });
  }

  const loading = vendors === undefined;

  return (
    <div className="min-h-screen">
      <TopBar actions={<>
        <button type="button" className="button-ghost !min-h-10 !px-3" disabled={busy !== null} onClick={() => void sample("load")}>{busy === "load" ? "Yükleniyor…" : "Örnek veri yükle"}</button>
        <button type="button" className="button-ghost !min-h-10 !px-3" disabled={busy !== null} onClick={() => void sample("delete")}>{busy === "delete" ? "Siliniyor…" : "Örnek veriyi sil"}</button>
      </>} />

      <main className="mx-auto max-w-[1480px] px-5 py-7 md:px-8 md:py-10">
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)]">
          <section className="min-w-0" aria-labelledby="yogunluk">
            <div className="mb-4">
              <h2 id="yogunluk" className="font-display text-2xl font-semibold tracking-tight">Talep yoğunluğu</h2>
              <p className="mt-1 text-xs text-muted-foreground">Son 24 saat · anonim · satıcı konum geçmişi tutulmaz</p>
            </div>
            <div className="map-shell relative h-[380px] md:h-[480px]">
              <ClientOnly fallback={<MapPlaceholder />}>
                <Suspense fallback={<MapPlaceholder />}><BelediyeMap points={view.points} fitKey={fitKey} /></Suspense>
              </ClientOnly>
            </div>
          </section>

          <aside className="grid min-w-0 content-start gap-4 sm:grid-cols-2" aria-label="Özet">
            <div className="sm:col-span-2">
              <Stat label="Şu an açık satıcı" value={loading ? "–" : view.open.length}>
                <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {CATEGORY_VALUES.map((category) => {
                    const Icon = CATEGORY_ICONS[category] ?? ShoppingBasket;
                    return (
                      <li key={category} className="flex items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0 text-primary" />
                        <span className="min-w-0 flex-1 truncate text-muted-foreground">{categoryShort(category)}</span>
                        <b className="tabular-nums">{view.open.filter((v) => v.urun === category).length}</b>
                      </li>
                    );
                  })}
                </ul>
              </Stat>
            </div>
            <Stat label="Aktif satıcı" value={loading ? "–" : view.active} note={`son 7 günde en az ${AKTIF_GUN_ESIGI} farklı gün “Buradayım” diyen`} />
            <Stat label="Talep · son 24 saat" value={demands === undefined ? "–" : view.demands24.length} />
            <div className="sm:col-span-2">
              <Stat label="İndirim duyurusu · 7 gün" value={discounts === undefined ? "–" : view.discounts7.length} note="israfın önlendiği satış" />
            </div>
          </aside>
        </div>

        <div className="mt-10 grid min-w-0 gap-8 xl:grid-cols-2">
          <section className="min-w-0" aria-labelledby="bosluk">
            <SectionTitle title="Talep var, satıcı yok" subtitle={`${BOS_BOLGE_YARICAPI} m içinde o üründen açık satıcı yok · yeni izin noktası önerisi`} />
            <div className="panel overflow-x-auto !rounded-2xl">
              <table className="w-full text-sm">
                <thead><tr><th className={th}>Bölge</th><th className={th}>Ürün</th><th className={`${th} text-right`}>Talep</th><th className={`${th} hidden text-right sm:table-cell`}>En yakın açık satıcı</th></tr></thead>
                <tbody>
                  {view.gaps.map((row) => (
                    <tr key={`${row.area}|${row.category}`}>
                      <td className={`${td} font-semibold`}><span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-muted-foreground" />{row.area}</span></td>
                      <td className={td}><ProductCell category={row.category} /></td>
                      <td className={`${td} text-right font-semibold tabular-nums`}>{row.count}</td>
                      <td className={`${td} hidden text-right text-muted-foreground tabular-nums sm:table-cell`}>{row.nearest === Infinity ? "yok" : formatDistance(row.nearest)}</td>
                    </tr>
                  ))}
                  {view.gaps.length === 0 && <tr><td colSpan={4} className={`${td} py-8 text-center text-muted-foreground`}>{demands === undefined ? "Yükleniyor…" : "Karşılanmayan talep bölgesi yok."}</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <section className="min-w-0" aria-labelledby="onay">
            <SectionTitle title="Onay bekleyenler" subtitle="İzni onaylanmamış satıcılar · en yeni kayıt üstte" />
            <div className="panel overflow-x-auto !rounded-2xl">
              <table className="w-full text-sm">
                <thead><tr><th className={th}>Satıcı</th><th className={th}>Ürün</th><th className={th}>İzin no</th><th className={`${th} hidden sm:table-cell`}>Kayıt</th><th className={th}><span className="sr-only">İşlem</span></th></tr></thead>
                <tbody>
                  {view.pending.map((vendor) => (
                    <tr key={vendor.id}>
                      <td className={td}><span className="font-semibold">{vendor.ad}</span>{(vendor.seed || vendor.demo) && <span className="text-muted-foreground"> (örnek)</span>}</td>
                      <td className={td}><ProductCell category={vendor.urun} /></td>
                      <td className={td}>{vendor.izinNo ? <span className="font-medium">{vendor.izinNo}</span> : <span className="text-muted-foreground">girilmedi</span>}</td>
                      <td className={`${td} hidden text-muted-foreground sm:table-cell`}>{vendor.olusturma ? ago(vendor.olusturma, now) : ""}</td>
                      <td className={`${td} text-right`}>
                        <button type="button" className="button-primary !min-h-9 !gap-1.5 whitespace-nowrap !px-3 sm:!px-4" disabled={approving.has(vendor.id)} onClick={() => void approve(vendor)}>
                          <BadgeCheck className="hidden h-4 w-4 sm:block" /> Onayla
                        </button>
                      </td>
                    </tr>
                  ))}
                  {view.pending.length === 0 && <tr><td colSpan={5} className={`${td} py-8 text-center text-muted-foreground`}>{loading ? "Yükleniyor…" : "Onay bekleyen satıcı yok."}</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

function MapPlaceholder() {
  return <div className="grid h-full place-items-center bg-secondary"><span className="badge"><MapPin className="h-4 w-4" /> Harita hazırlanıyor…</span></div>;
}
