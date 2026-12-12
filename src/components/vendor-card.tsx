import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BadgeCheck, Clock3, CreditCard, MapPin, Package, Percent, Star } from "lucide-react";
import { tablaImage } from "@/lib/tabla-assets";
import { categoryLabel, relativeTime, type VendorSummary } from "@/lib/tabla";

export function VendorCard({ vendor, selected, onSelect }: {
  vendor: VendorSummary;
  selected: boolean;
  onSelect: () => void;
}) {
  const session = vendor.active_session;
  return (
    <article
      className="panel group relative flex min-h-[178px] gap-4 overflow-hidden !rounded-2xl p-3 transition-all hover:-translate-y-0.5 hover:shadow-lift sm:gap-5"
      data-selected={selected}
      onMouseEnter={onSelect}
    >
      <Link to="/vendor/$vendorId" params={{ vendorId: vendor.id }} className="relative block w-[112px] shrink-0 overflow-hidden rounded-xl sm:w-[150px]">
        <img src={tablaImage(vendor.image_url, vendor.category)} alt={vendor.business_name} className="image-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
        {vendor.is_demo && <span className="badge absolute left-2 top-2 !bg-card/90">Demo</span>}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col py-1 pr-1">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="eyebrow !text-[0.6rem] text-muted-foreground">{categoryLabel(vendor.category)}</p>
            <h3 className="mt-1 font-display text-lg font-semibold leading-tight tracking-tight sm:text-xl">
              <Link to="/vendor/$vendorId" params={{ vendorId: vendor.id }}>{vendor.business_name}</Link>
            </h3>
          </div>
          <Link to="/vendor/$vendorId" params={{ vendorId: vendor.id }} aria-label={`${vendor.business_name} sayfasını aç`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border transition-colors hover:bg-secondary">
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 text-sun" /> {vendor.average_rating?.toFixed(1) ?? "Yeni"} <span>({vendor.review_count})</span></span>
          <span className="flex items-center gap-1"><Package className="h-3.5 w-3.5" /> {vendor.product_count} ürün</span>
          {vendor.permit_approved && <span className="flex items-center gap-1 font-semibold text-success"><BadgeCheck className="h-3.5 w-3.5" /> Belediye izinli</span>}
          {vendor.card_accepted && <span className="flex items-center gap-1"><CreditCard className="h-3.5 w-3.5" /> Temassız ödeme kabul eder</span>}
        </div>
        {vendor.discount && <p className="mt-2"><span className="badge badge-warm"><Percent className="h-3 w-3" /> {vendor.discount.text}{vendor.discount.price ? ` · ${vendor.discount.price}` : ""}</span></p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          {session ? (
            <div>
              <span className={session.status === "active" ? "badge badge-live" : "badge badge-warm"}>
                <span className="status-dot !h-1.5 !w-1.5" data-paused={session.status === "paused"} />
                {session.status === "active" ? "Şu an satışta" : "Mola verdi"}
              </span>
              <p className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground"><MapPin className="h-3 w-3" /> {session.location_label ?? "Konum paylaşılıyor"} · {relativeTime(session.updated_at)}</p>
            </div>
          ) : (
            <div>
              <span className="badge">Şu an çevrimdışı</span>
              {vendor.working_hours && <p className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground"><Clock3 className="h-3 w-3" /> {vendor.working_hours}</p>}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
