import L from "leaflet";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { VendorSummary } from "@/lib/tabla";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

export default function TablaMap({ vendors, selectedId, onSelect }: {
  vendors: VendorSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const live = vendors.filter((vendor) => vendor.active_session);
  return (
    <MapContainer center={[41.011, 28.968]} zoom={14} scrollWheelZoom className="h-full min-h-[420px] w-full">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {live.map((vendor) => {
        const session = vendor.active_session!;
        const paused = session.status === "paused";
        const icon = L.divIcon({
          className: "",
          html: `<div class="tabla-marker" data-paused="${paused}" data-approved="${vendor.permit_approved}" aria-label="${escapeHtml(vendor.business_name)}${vendor.permit_approved ? " · Belediye izinli" : ""}"><span>${escapeHtml(vendor.business_name.charAt(0))}</span></div>`,
          iconSize: [42, 42],
        });
        return (
          <Marker
            key={vendor.id}
            position={[session.latitude, session.longitude]}
            icon={icon}
            title={vendor.permit_approved ? `${vendor.business_name} · Belediye izinli` : vendor.business_name}
            zIndexOffset={selectedId === vendor.id ? 1000 : 0}
            eventHandlers={{ click: () => onSelect(vendor.id) }}
          />
        );
      })}
    </MapContainer>
  );
}
