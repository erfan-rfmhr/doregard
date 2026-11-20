import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { renderToStaticMarkup } from "react-dom/server";
import "leaflet/dist/leaflet.css";
import { Crosshair, House, Minus, Plus } from "lucide-react";
import PlaceSearch from "./PlaceSearch";
import { fa } from "./lib/utils";

const center = [
  Number(import.meta.env.VITE_MAP_LAT || 35.6892),
  Number(import.meta.env.VITE_MAP_LNG || 51.3890),
];
const zoom = Number(import.meta.env.VITE_MAP_ZOOM || 12);
const tileUrl = import.meta.env.VITE_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const attribution = import.meta.env.VITE_TILE_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export const routeColor = (index) => `var(--route-${index % 6 + 1})`;

function marker(point, label, caption, depot) {
  const pin = document.createElement("span");
  if (depot) {
    pin.innerHTML = renderToStaticMarkup(<House size={19} aria-hidden="true" />);
  } else {
    pin.textContent = label;
  }
  return L.marker([point.lat, point.lng], {
    keyboard: false,
    title: caption,
    icon: L.divIcon({
      html: pin, className: depot ? "map-pin depot-pin" : "map-pin",
      iconSize: depot ? [34, 34] : [29, 29], iconAnchor: depot ? [17, 17] : [14, 14],
    }),
  });
}

export default function MapView({ depot, stops, routes, onPick, revision, disabled }) {
  const canvas = useRef(null);
  const map = useRef(null);
  const layers = useRef(null);
  const pick = useRef(onPick);
  const [tileError, setTileError] = useState(false);
  pick.current = onPick;

  useEffect(() => {
    const instance = L.map(canvas.current, { zoomControl: false }).setView(center, zoom);
    map.current = instance;
    instance.attributionControl.setPrefix(false);
    L.tileLayer(tileUrl, { attribution, maxZoom: 19 })
      .on("tileerror", () => setTileError(true))
      .on("tileload", () => setTileError(false))
      .addTo(instance);
    layers.current = L.layerGroup().addTo(instance);
    instance.on("click", ({ latlng }) => pick.current(latlng.wrap()));
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(canvas.current);
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    layers.current.clearLayers();
    routes.forEach((route, i) => L.polyline(route.geometry, {
      color: routeColor(i), opacity: 0.96, weight: 5, interactive: false,
    }).addTo(layers.current));
    if (depot) marker(depot, "", depot.name || "مبدأ", true).addTo(layers.current);
    stops.forEach((stop, i) => marker(stop, fa(i + 1), stop.name, false).addTo(layers.current));
  }, [depot, stops, routes]);

  const points = useRef([]);
  points.current = [depot, ...stops].filter(Boolean);
  useEffect(() => {
    if (revision && points.current.length) {
      map.current.fitBounds(points.current.map((p) => [p.lat, p.lng]), { padding: [50, 50], maxZoom: 15 });
    }
  }, [revision]);

  return (
    <div className="map-shell">
      <PlaceSearch disabled={disabled} onSelect={(place) => map.current.setView([place.lat, place.lng], Math.max(map.current.getZoom(), 16))} />
      <div ref={canvas} className="route-map" aria-label="نقشهٔ انتخاب مبدأ و مقصد" />
      <div className="map-controls">
        <button className="icon-button" aria-label="بزرگ‌نمایی نقشه" onClick={() => map.current.zoomIn()}><Plus size={19} /></button>
        <button className="icon-button" aria-label="کوچک‌نمایی نقشه" onClick={() => map.current.zoomOut()}><Minus size={19} /></button>
        <button className="icon-button" disabled={disabled} aria-label="افزودن نقطه در مرکز نقشه" title="افزودن نقطه در مرکز نقشه" onClick={() => pick.current(map.current.getCenter().wrap())}><Crosshair size={19} /></button>
      </div>
      {tileError && <div className="tile-error" role="status">بارگذاری پس‌زمینهٔ نقشه ممکن نشد.</div>}
    </div>
  );
}
