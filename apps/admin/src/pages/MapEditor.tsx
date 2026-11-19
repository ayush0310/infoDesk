/**
 * Map editor: upload a floor plan, place/move pins (click or drag), and draw routes as one line per
 * floor with Leaflet-Geoman. Coordinates are stored as % of the plan image.
 */
import L from '../lib/leaflet';
import '@geoman-io/leaflet-geoman-free';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';
import { DEFAULT_LANG, pictogramUrl, type LocalizedText } from '@infodesk/shared';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { Label, LocalizedInput, MediaInput, inputClass } from '../components/fields';
import { api, mediaUrl } from '../lib/api';
import { useList } from '../lib/useList';

const hi = (v: unknown) => (v as LocalizedText | null)?.[DEFAULT_LANG] ?? '';
type Pt = [number, number];

interface FloorRow {
  id: string;
  buildingId: string;
  level: number;
  label: LocalizedText;
  shortLabel: string;
  mapImage: string | null;
  width: number | null;
  height: number | null;
}
interface LocRow {
  id: string;
  floorId: string;
  name: LocalizedText;
  roomNumber: string | null;
  pictogram: string;
  isPublic: boolean;
  x: number | null;
  y: number | null;
  [k: string]: unknown;
}
interface Segment {
  floorId: string;
  points: Pt[];
  via?: 'lift' | 'stairs' | 'ramp';
}
interface RouteRow {
  id?: string;
  fromLocationId: string;
  toLocationId: string;
  segments: Segment[];
  directions: LocalizedText;
  accessible: boolean;
}

export function MapEditor() {
  const floors = useList<FloorRow>('/floors');
  const locations = useList<LocRow>('/locations');
  const routes = useList<RouteRow & { id: string }>('/routes');
  const [floorId, setFloorId] = useState<string | null>(null);
  const [mode, setMode] = useState<'pins' | 'routes'>('pins');
  const [placing, setPlacing] = useState<string | null>(null);
  const [route, setRoute] = useState<RouteRow | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const floor = floors.rows?.find((f) => f.id === floorId) ?? floors.rows?.[0];
  const onFloor = (locations.rows ?? []).filter((l) => l.floorId === floor?.id);
  const name = (id: string) => {
    const l = locations.rows?.find((x) => x.id === id);
    return l ? `${l.roomNumber ? `${l.roomNumber} – ` : ''}${hi(l.name)}` : '?';
  };

  const savePin = async (loc: LocRow, pin: Pt | null) => {
    await api(`/locations/${loc.id}`, {
      method: 'PUT',
      json: { ...loc, x: pin?.[0] ?? null, y: pin?.[1] ?? null },
    });
    setPlacing(null);
    locations.reload();
  };

  const savePlan = async (key: string | null, width?: number, height?: number) => {
    if (!floor) return;
    await api(`/floors/${floor.id}`, {
      method: 'PUT',
      json: { ...floor, mapImage: key, width: width ?? null, height: height ?? null },
    });
    floors.reload();
  };

  const saveRoute = async () => {
    if (!route) return;
    try {
      await api(route.id ? `/routes/${route.id}` : '/routes', {
        method: route.id ? 'PUT' : 'POST',
        json: route,
      });
      setMessage('Route saved.');
      setRoute(null);
      routes.reload();
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  if (!floors.rows || !locations.rows || !routes.rows) return <p>Loading…</p>;
  if (!floor) return <p>Add a floor first (Floors page).</p>;
  const segment = route?.segments.find((s) => s.floorId === floor.id);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Map editor</h1>
      <div className="flex flex-wrap gap-2">
        {floors.rows.map((f) => (
          <button
            key={f.id}
            type="button"
            className={f.id === floor.id ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setFloorId(f.id)}
          >
            {hi(f.label)}
          </button>
        ))}
        <span className="mx-2 border-l" />
        <button
          type="button"
          className={mode === 'pins' ? 'btn-primary' : 'btn-secondary'}
          onClick={() => setMode('pins')}
        >
          Pins
        </button>
        <button
          type="button"
          className={mode === 'routes' ? 'btn-primary' : 'btn-secondary'}
          onClick={() => setMode('routes')}
        >
          Routes
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div>
          {floor.mapImage && floor.width && floor.height ? (
            <PlanMap
              floor={floor}
              locations={onFloor}
              placing={placing}
              onPlace={(pin) => {
                const loc = onFloor.find((l) => l.id === placing);
                if (loc) void savePin(loc, pin);
              }}
              onDrag={(loc, pin) => void savePin(loc, pin)}
              segment={mode === 'routes' && route ? segment : undefined}
              drawing={mode === 'routes' && !!route}
              onSegment={(points) =>
                route &&
                setRoute({
                  ...route,
                  segments: segment
                    ? route.segments.map((s) => (s === segment ? { ...s, points } : s))
                    : [
                        ...route.segments,
                        {
                          floorId: floor.id,
                          points,
                          ...(route.segments.length ? { via: 'lift' as const } : {}),
                        },
                      ],
                })
              }
            />
          ) : (
            <p className="rounded border bg-white p-6 text-slate-600">
              No floor plan yet — upload one on the right.
            </p>
          )}
          {placing && (
            <p className="mt-2 font-semibold text-emerald-800">
              Click on the map where "{name(placing)}" is.
            </p>
          )}
        </div>

        <aside className="space-y-4">
          <Label
            label="Floor plan image"
            help="PNG/JPG/WebP; resized to 2000 px wide. See docs/floor-plans.md."
          >
            <MediaInput
              kind="floor"
              value={floor.mapImage}
              onChange={(key, up) => void savePlan(key, up?.width, up?.height)}
            />
          </Label>

          {mode === 'pins' && (
            <ul className="max-h-[60vh] divide-y overflow-auto rounded border bg-white text-sm">
              {onFloor.map((l) => (
                <li key={l.id} className="flex items-center gap-2 p-2">
                  <img
                    src={pictogramUrl(l.pictogram, import.meta.env.BASE_URL)}
                    alt=""
                    className="size-5"
                  />
                  <span className={`flex-1 ${l.isPublic ? '' : 'text-slate-400'}`}>
                    {name(l.id)}
                  </span>
                  <button
                    type="button"
                    className="text-emerald-800 underline"
                    onClick={() => setPlacing(l.id)}
                  >
                    {l.x === null ? 'Place' : 'Move'}
                  </button>
                  {l.x !== null && (
                    <button
                      type="button"
                      className="text-red-700 underline"
                      onClick={() => void savePin(l, null)}
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {mode === 'routes' && !route && (
            <div className="space-y-2">
              <button
                type="button"
                className="btn-primary w-full"
                onClick={() =>
                  setRoute({
                    fromLocationId: '',
                    toLocationId: '',
                    segments: [],
                    directions: { [DEFAULT_LANG]: '' },
                    accessible: true,
                  })
                }
              >
                + New route
              </button>
              {message && <p className="text-sm">{message}</p>}
              <ul className="max-h-[55vh] divide-y overflow-auto rounded border bg-white text-sm">
                {routes.rows.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 p-2">
                    <span className="flex-1">
                      {name(r.fromLocationId)} → {name(r.toLocationId)}
                    </span>
                    <button
                      type="button"
                      className="text-emerald-800 underline"
                      onClick={() => setRoute(r)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-red-700 underline"
                      onClick={async () => {
                        if (confirm('Delete this route?')) {
                          await api(`/routes/${r.id}`, { method: 'DELETE' });
                          routes.reload();
                        }
                      }}
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {mode === 'routes' && route && (
            <div className="space-y-3 rounded border bg-white p-3">
              {(['fromLocationId', 'toLocationId'] as const).map((field) => (
                <Label key={field} label={field === 'fromLocationId' ? 'From' : 'To'}>
                  <select
                    className={inputClass}
                    value={route[field]}
                    onChange={(e) => setRoute({ ...route, [field]: e.target.value })}
                  >
                    <option value="">— choose —</option>
                    {locations
                      .rows!.filter((l) => l.isPublic)
                      .map((l) => (
                        <option key={l.id} value={l.id}>
                          {name(l.id)}
                        </option>
                      ))}
                  </select>
                </Label>
              ))}
              <p className="text-sm text-slate-600">
                Draw the line on each floor the route uses: pick the floor above, then use the line
                tool on the map (top-left). Drag points to adjust. Start at "From" and end at "To".
              </p>
              <ol className="list-decimal pl-5 text-sm">
                {route.segments.map((s, i) => (
                  <li key={i} className="py-1">
                    {hi(floors.rows!.find((f) => f.id === s.floorId)?.label)} ({s.points.length}{' '}
                    points)
                    {i > 0 && (
                      <select
                        className="ml-2 rounded border px-1"
                        value={s.via ?? 'lift'}
                        onChange={(e) =>
                          setRoute({
                            ...route,
                            segments: route.segments.map((x) =>
                              x === s ? { ...x, via: e.target.value as Segment['via'] } : x,
                            ),
                          })
                        }
                      >
                        <option value="lift">via lift</option>
                        <option value="stairs">via stairs</option>
                        <option value="ramp">via ramp</option>
                      </select>
                    )}
                    <button
                      type="button"
                      className="ml-2 text-red-700 underline"
                      onClick={() =>
                        setRoute({ ...route, segments: route.segments.filter((x) => x !== s) })
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ol>
              <Label label="Directions in words (Hinglish, with landmarks)">
                <LocalizedInput
                  value={route.directions}
                  onChange={(v) => setRoute({ ...route, directions: v ?? {} })}
                  multiline
                />
              </Label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={route.accessible}
                  onChange={(e) => setRoute({ ...route, accessible: e.target.checked })}
                />
                Wheelchair friendly (no stairs)
              </label>
              {message && <p className="text-sm text-red-700">{message}</p>}
              <div className="flex gap-2">
                <button type="button" className="btn-primary" onClick={() => void saveRoute()}>
                  Save route
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setRoute(null);
                    setMessage(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/** The Leaflet map. Rebuilt when the floor changes; overlays redrawn when data changes. */
function PlanMap({
  floor,
  locations,
  placing,
  onPlace,
  onDrag,
  segment,
  drawing,
  onSegment,
}: {
  floor: FloorRow;
  locations: LocRow[];
  placing: string | null;
  onPlace: (pin: Pt) => void;
  onDrag: (loc: LocRow, pin: Pt) => void;
  segment?: Segment;
  drawing: boolean;
  onSegment: (points: Pt[]) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const handlers = useRef({ onPlace, onDrag, onSegment, placing });
  handlers.current = { onPlace, onDrag, onSegment, placing };
  const w = floor.width!;
  const h = floor.height!;
  const toLatLng = ([x, y]: Pt) => L.latLng(h - (y / 100) * h, (x / 100) * w);
  const toPt = (ll: L.LatLng): Pt => [
    Math.round((ll.lng / w) * 10000) / 100,
    Math.round(((h - ll.lat) / h) * 10000) / 100,
  ];

  useEffect(() => {
    const bounds = L.latLngBounds([0, 0], [h, w]);
    const map = L.map(el.current!, {
      crs: L.CRS.Simple,
      minZoom: -3,
      maxZoom: 2,
      zoomSnap: 0.25,
      attributionControl: false,
    });
    L.imageOverlay(mediaUrl(floor.mapImage)!, bounds).addTo(map);
    map.fitBounds(bounds);
    layer.current = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (handlers.current.placing) handlers.current.onPlace(toPt(e.latlng));
    });
    map.on('pm:create', (e) => {
      const line = e.layer as L.Polyline;
      handlers.current.onSegment((line.getLatLngs() as L.LatLng[]).map(toPt));
      map.removeLayer(line);
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floor.id, floor.mapImage, w, h]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layer.current;
    if (!map || !group) return;
    group.clearLayers();
    for (const loc of locations) {
      if (loc.x === null || loc.y === null) continue;
      L.marker(toLatLng([loc.x, loc.y]), {
        draggable: !drawing,
        title: hi(loc.name),
        icon: L.divIcon({
          className: '',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `<img src="${pictogramUrl(loc.pictogram, import.meta.env.BASE_URL)}" style="width:28px;height:28px;background:#fff;border-radius:50%;border:2px solid #065f46;padding:2px" alt="">`,
        }),
      })
        .bindTooltip(`${loc.roomNumber ? `${loc.roomNumber} – ` : ''}${hi(loc.name)}`)
        .on('dragend', (e) =>
          handlers.current.onDrag(loc, toPt((e.target as L.Marker).getLatLng())),
        )
        .addTo(group);
    }
    map.pm.removeControls();
    if (drawing) {
      if (segment && segment.points.length > 1) {
        const line = L.polyline(segment.points.map(toLatLng), {
          color: '#b45309',
          weight: 6,
        }).addTo(group);
        line.pm.enable({ allowSelfIntersection: true });
        line.on('pm:edit', () =>
          handlers.current.onSegment((line.getLatLngs() as L.LatLng[]).map(toPt)),
        );
      } else {
        map.pm.addControls({
          position: 'topleft',
          drawMarker: false,
          drawCircleMarker: false,
          drawPolygon: false,
          drawRectangle: false,
          drawCircle: false,
          drawText: false,
          editMode: false,
          dragMode: false,
          cutPolygon: false,
          removalMode: false,
          rotateMode: false,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locations, drawing, segment]);

  return (
    <div
      ref={el}
      className={`h-[70vh] w-full rounded border bg-white ${placing ? 'cursor-crosshair' : ''}`}
    />
  );
}
