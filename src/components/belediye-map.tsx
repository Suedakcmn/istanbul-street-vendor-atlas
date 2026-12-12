// Talep yoğunluğu: her talep için ~90 m yarıçaplı, kenarsız, yarı saydam (0.2) vurgu renginde daire.
// Üst üste bindikçe koyulaşır; ayrı bir ısı haritası kütüphanesi gerekmez.
import { useEffect } from "react";
import { Circle, MapContainer, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { LatLng } from "@/lib/tabla";

function FitToDemands({ points, fitKey }: { points: LatLng[]; fitKey: number }) {
  const map = useMap();
  const hasPoints = points.length > 0;
  // Veri ilk geldiğinde (ve örnek veri yüklenince: fitKey artar) taleplere sığdır; sonraki güncellemelerde haritayı oynatma.
  useEffect(() => {
    if (!hasPoints) return;
    map.fitBounds(points.map((p) => [p.lat, p.lng] as [number, number]), { padding: [40, 40], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, hasPoints, fitKey]);
  return null;
}

export default function BelediyeMap({ points, fitKey }: { points: (LatLng & { id: string })[]; fitKey: number }) {
  return (
    <MapContainer center={[41.0135, 28.9705]} zoom={15} scrollWheelZoom className="h-full w-full">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {points.map((p) => (
        <Circle
          key={p.id}
          center={[p.lat, p.lng]}
          radius={90}
          pathOptions={{ stroke: false, fillColor: "#c2410c", fillOpacity: 0.2, className: "heat-dot", interactive: false }}
        />
      ))}
      <FitToDemands points={points} fitKey={fitKey} />
    </MapContainer>
  );
}
