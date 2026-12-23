"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, LngLatBoundsLike, Map as MapLibre } from "maplibre-gl";
import type { Prospect } from "@/lib/pipeline";

export type Zone = { code: string; radius: number } | null;
type Props = { zone: Zone; points: Prospect[]; selected: Prospect | null; detailOpen: boolean; onSelect: (id: string) => void };

const empty = { type: "FeatureCollection" as const, features: [] };
const toPoints = (l: Prospect[]) => ({
  type: "FeatureCollection" as const,
  features: l.filter((p) => p.lat != null && p.lon != null).map((p) => ({ type: "Feature" as const, properties: { id: p.id, name: p.name }, geometry: { type: "Point" as const, coordinates: [p.lon!, p.lat!] } })),
});
const FRANCE: LngLatBoundsLike = [[-5.2, 41.3], [9.6, 51.2]];

// Laisse la place aux panneaux posés sur la carte
const padding = (detail: boolean) => (innerWidth >= 768 ? { top: 48, bottom: 48, left: innerWidth >= 1024 ? 484 : 400, right: detail && innerWidth >= 1280 ? 540 : 48 } : { top: 72, bottom: 48, left: 24, right: 24 });

export function MapView({ zone, points, selected, detailOpen, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const select = useRef(onSelect);
  useEffect(() => { select.current = onSelect; }, [onSelect]);
  const fitted = useRef(false);

  useEffect(() => {
    let dead = false;
    import("maplibre-gl").then((gl) => {
      if (dead || !box.current) return;
      const m = new gl.Map({ container: box.current, style: "https://tiles.openfreemap.org/styles/positron", bounds: FRANCE, fitBoundsOptions: { padding: padding(false) }, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
      map.current = m;
      m.touchZoomRotate.disableRotation();
      m.on("load", () => {
        // Teintes de Klubbi : eau ciel, terre crème
        for (const l of m.getStyle().layers) {
          if (l.type === "background") m.setPaintProperty(l.id, "background-color", "#fbf8f0");
          else if (l.type === "fill" && /water/.test(l.id)) m.setPaintProperty(l.id, "fill-color", "#c9dcfb");
          else if (l.type === "line" && /water/.test(l.id)) m.setPaintProperty(l.id, "line-color", "#c9dcfb");
          else if (l.id === "landuse_residential") m.setPaintProperty(l.id, "fill-color", "#f5efe0");
          else if (l.type === "fill" && /park|wood/.test(l.id)) m.setPaintProperty(l.id, "fill-color", "#e6efdc");
        }
        m.addSource("zone", { type: "geojson", data: empty });
        m.addLayer({ id: "zone-fill", type: "fill", source: "zone", paint: { "fill-color": "#f5c451", "fill-opacity": 0.14 } });
        m.addLayer({ id: "zone-line", type: "line", source: "zone", paint: { "line-color": "#1f2025", "line-width": 2 } });
        m.addSource("shops", { type: "geojson", data: empty, cluster: true, clusterRadius: 44, clusterMaxZoom: 14 });
        m.addLayer({ id: "clusters", type: "circle", source: "shops", filter: ["has", "point_count"], paint: { "circle-color": "#1f2025", "circle-radius": ["step", ["get", "point_count"], 15, 20, 19, 100, 25], "circle-stroke-width": 3, "circle-stroke-color": "#ffffff" } });
        m.addLayer({ id: "cluster-count", type: "symbol", source: "shops", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-allow-overlap": true }, paint: { "text-color": "#ffffff" } });
        m.addLayer({ id: "shop", type: "circle", source: "shops", filter: ["!", ["has", "point_count"]], paint: { "circle-color": "#1f2025", "circle-radius": 7, "circle-stroke-width": 2.5, "circle-stroke-color": "#ffffff" } });
        m.addSource("picked", { type: "geojson", data: empty });
        m.addLayer({ id: "picked", type: "circle", source: "picked", paint: { "circle-color": "#f5c451", "circle-radius": 12, "circle-stroke-width": 4, "circle-stroke-color": "#1f2025" } });
        // Zone élargie autour du doigt : les points sont petits
        m.on("click", (e) => {
          const { x, y } = e.point;
          if (m.queryRenderedFeatures(e.point, { layers: ["clusters"] }).length) return;
          const id = (m.queryRenderedFeatures(e.point, { layers: ["shop"] })[0] || m.queryRenderedFeatures([[x - 14, y - 14], [x + 14, y + 14]], { layers: ["shop"] })[0])?.properties?.id;
          if (id) select.current(id);
        });
        m.on("click", "clusters", async (e) => {
          const f = e.features?.[0];
          if (!f || f.geometry.type !== "Point") return;
          const zoom = await (m.getSource("shops") as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id);
          m.easeTo({ center: f.geometry.coordinates as [number, number], zoom });
        });
        for (const l of ["shop", "clusters"]) {
          m.on("mouseenter", l, () => { m.getCanvas().style.cursor = "pointer"; });
          m.on("mouseleave", l, () => { m.getCanvas().style.cursor = ""; });
        }
        setReady(true);
      });
    }).catch(() => setFailed(true)); // sans WebGL, la liste suffit
    return () => { dead = true; map.current?.remove(); map.current = null; };
  }, []);

  // Contour de la commune ou cercle autour de son centre
  useEffect(() => {
    if (!ready || !zone) return;
    const ctrl = new AbortController();
    fetch(`https://geo.api.gouv.fr/communes/${zone.code}?fields=centre,contour`, { signal: ctrl.signal }).then((r) => r.json()).then((c) => {
      const [lon, lat] = c.centre.coordinates as [number, number];
      const dLat = zone.radius / 111.32, dLon = dLat / Math.cos((lat * Math.PI) / 180);
      const geometry = zone.radius ? { type: "Polygon", coordinates: [Array.from({ length: 73 }, (_, i) => [lon + dLon * Math.cos((i * Math.PI) / 36), lat + dLat * Math.sin((i * Math.PI) / 36)])] } : c.contour;
      const pts = (geometry.coordinates as unknown[]).flat(geometry.type === "MultiPolygon" ? 2 : 1) as [number, number][];
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      (map.current?.getSource("zone") as GeoJSONSource | undefined)?.setData({ type: "Feature", properties: {}, geometry });
      map.current?.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: padding(false), duration: 1200 });
      fitted.current = true;
    }).catch(() => {});
    return () => ctrl.abort();
  }, [ready, zone]);

  useEffect(() => {
    if (!ready) return;
    const data = toPoints(points);
    (map.current!.getSource("shops") as GeoJSONSource).setData(data);
    if (!fitted.current && data.features.length) {
      fitted.current = true;
      // 5 % les plus éloignés ignorés, pour cadrer là où sont les commerces
      const cut = (i: 0 | 1) => { const v = data.features.map((f) => f.geometry.coordinates[i]).sort((a, b) => a - b); return [v[Math.floor(v.length * 0.05)], v[Math.ceil(v.length * 0.95) - 1]]; };
      const [x, y] = [cut(0), cut(1)];
      map.current!.fitBounds([[x[0], y[0]], [x[1], y[1]]], { padding: padding(false), maxZoom: 15, duration: 0 });
    }
  }, [ready, points]);

  useEffect(() => {
    if (!ready) return;
    (map.current!.getSource("picked") as GeoJSONSource).setData(toPoints(selected ? [selected] : []));
    if (selected?.lat != null && selected.lon != null && innerWidth >= 768) map.current!.easeTo({ center: [selected.lon, selected.lat], zoom: Math.max(map.current!.getZoom(), 15), padding: padding(detailOpen), duration: 600 });
  }, [ready, selected, detailOpen]);

  return <div className="absolute inset-0 bg-gradient-to-b from-sky to-cream" aria-hidden={failed || undefined}><div ref={box} className="size-full" /></div>;
}
