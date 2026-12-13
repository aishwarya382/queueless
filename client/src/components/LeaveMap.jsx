import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export default function LeaveMap({ patientLat, patientLng, hospitalLat, hospitalLng, hospitalName }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [hospitalLat, hospitalLng],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer || hospitalLat == null || hospitalLng == null) return;

    layer.clearLayers();

    const hospitalIcon = L.divIcon({
      className: "qless-map-pin",
      html: `<div style="background:#0f172a;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);">Hospital</div>`,
      iconSize: [70, 26],
      iconAnchor: [35, 13],
    });

    L.marker([hospitalLat, hospitalLng], { icon: hospitalIcon })
      .bindPopup(hospitalName || "Hospital")
      .addTo(layer);

    if (patientLat != null && patientLng != null) {
      const patientIcon = L.divIcon({
        className: "qless-map-pin",
        html: `<div style="background:#0d9488;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);">You</div>`,
        iconSize: [42, 26],
        iconAnchor: [21, 13],
      });

      L.marker([patientLat, patientLng], { icon: patientIcon })
        .bindPopup("Your location")
        .addTo(layer);

      L.polyline(
        [
          [patientLat, patientLng],
          [hospitalLat, hospitalLng],
        ],
        { color: "#0d9488", weight: 4, dashArray: "8 6" }
      ).addTo(layer);

      const bounds = L.latLngBounds(
        [patientLat, patientLng],
        [hospitalLat, hospitalLng]
      );
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    } else {
      map.setView([hospitalLat, hospitalLng], 14);
    }
  }, [patientLat, patientLng, hospitalLat, hospitalLng, hospitalName]);

  return (
    <div
      ref={containerRef}
      className="h-56 w-full overflow-hidden rounded-xl border border-slate-200"
      aria-label="Map showing your location and hospital route"
    />
  );
}
