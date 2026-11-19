/**
 * Floor-plan map (Leaflet, CRS.Simple). Loaded lazily so Leaflet isn't in the first download.
 * Coordinates are % of the plan image; y grows downwards on the plan, upwards in Leaflet.
 */
import { formatPlace, pictogramUrl, type FloorDto, type LocationDto } from '@infodesk/shared';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { useConfig } from '../lib/config';

export interface FloorMapProps {
  floor: FloorDto;
  locations: LocationDto[];
  /** Destination to emphasise (bigger pin, popup open). */
  targetId?: string | null;
  /** "You are here" location. */
  hereId?: string | null;
  /** Route points on this floor, in %. */
  path?: [number, number][];
  className?: string;
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default function FloorMap({
  floor,
  locations,
  targetId,
  hereId,
  path,
  className = 'h-[55vh]',
}: FloorMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const { t, ui, lang } = useConfig();
  // Compare the route by value so re-renders with an equal path don't rebuild the map.
  const pathKey = JSON.stringify(path ?? []);

  useEffect(() => {
    const route = JSON.parse(pathKey) as [number, number][];
    if (!el.current || !floor.mapImageUrl || !floor.width || !floor.height) return;
    const w = floor.width;
    const h = floor.height;
    const toLatLng = ([x, y]: [number, number]) => L.latLng(h - (y / 100) * h, (x / 100) * w);
    const bounds = L.latLngBounds([0, 0], [h, w]);
    const brand = getComputedStyle(document.documentElement).getPropertyValue('--color-brand');

    const map = L.map(el.current, {
      crs: L.CRS.Simple,
      minZoom: -3,
      maxZoom: 1,
      zoomSnap: 0.25,
      attributionControl: false,
      // No fade-in: the plan shows as soon as it has loaded (faster on slow phones).
      fadeAnimation: false,
      maxBounds: bounds.pad(0.2),
    });
    L.imageOverlay(floor.mapImageUrl, bounds).addTo(map);
    // Shrink ordinary pins when zoomed out so they don't pile on top of each other.
    const onZoom = () => el.current?.classList.toggle('map-zoomed-out', map.getZoom() < -0.5);
    map.on('zoomend', onZoom);

    if (route.length > 1) {
      L.polyline(route.map(toLatLng), {
        color: brand || '#12743b',
        weight: 8,
        opacity: 0.85,
      }).addTo(map);
    }

    let target: L.Marker | undefined;
    for (const loc of locations) {
      if (loc.floor.id !== floor.id || loc.x === null || loc.y === null) continue;
      const isTarget = loc.id === targetId;
      const isHere = loc.id === hereId;
      const size = isTarget || isHere ? 52 : 34;
      const cls = isTarget ? 'map-pin map-pin-target' : isHere ? 'map-pin map-pin-here' : 'map-pin';
      const picto = pictogramUrl(isHere ? 'map' : loc.pictogram, import.meta.env.BASE_URL);
      const marker = L.marker(toLatLng([loc.x, loc.y]), {
        title: t(loc.name),
        zIndexOffset: isTarget ? 1000 : isHere ? 900 : 0,
        icon: L.divIcon({
          className: '',
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          html: `<span class="${cls}"><span class="picto" style="--picto:url('${picto}')"></span></span>`,
        }),
      })
        .bindPopup(
          `<strong>${escape(t(loc.name))}</strong><br>${escape(formatPlace(loc, lang))}` +
            (isHere ? `<br><em>${escape(ui('map.youAreHere'))}</em>` : ''),
        )
        .addTo(map);
      if (isTarget) target = marker;
    }

    if (route.length > 1) {
      map.fitBounds(L.latLngBounds(route.map(toLatLng)), { padding: [40, 40] });
    } else {
      map.fitBounds(bounds);
    }
    if (target) {
      if (route.length < 2) map.setView(target.getLatLng(), Math.max(map.getZoom(), -1));
      target.openPopup();
    }
    onZoom();
    return () => {
      map.remove();
    };
  }, [floor, locations, targetId, hereId, pathKey, t, ui, lang]);

  return (
    <div
      ref={el}
      className={`${className} w-full overflow-hidden rounded-2xl border-2 border-slate-200 bg-white`}
      role="region"
      aria-label={t(floor.label)}
    />
  );
}
