'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

type LatLngTuple = [number, number];

interface OrderTrackerProps {
  address?: string;
  origin?: LatLngTuple;
  destination: LatLngTuple;
  onProgressComplete?: () => void;
  initialProgress?: number;
}

const DEFAULT_ORIGIN: LatLngTuple = [24.3636, 88.6084];

const TILE_URLS = [
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
];

function MapController({ route }: { route: LatLngTuple[] }) {
  const map = useMap();

  useEffect(() => {
    if (route && route.length >= 2) {
      const bounds = L.latLngBounds(route);
      map.fitBounds(bounds, {
        padding: [40, 40],
        maxZoom: 16,
        animate: true,
        duration: 1.5,
      });
    }
  }, [route, map]);

  return null;
}

export default function OrderTracker({
  address,
  origin = DEFAULT_ORIGIN,
  destination,
  onProgressComplete,
  initialProgress = 0,
}: OrderTrackerProps) {
  const [route, setRoute] = useState<LatLngTuple[]>([]);
  const [progress, setProgress] = useState(initialProgress);
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState(false);
  const [tileIndex, setTileIndex] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchRoute = useCallback(async () => {
    if (!destination || (destination[0] === 0 && destination[1] === 0)) return;

    try {
      setError(false);
      const url = `https://router.project-osrm.org/route/v1/driving/${origin[1]},${origin[0]};${destination[1]},${destination[0]}?overview=full&geometries=geojson`;

      const res = await fetch(url);
      const json = await res.json();

      if (json.code === 'Ok' && json.routes?.[0]?.geometry?.coordinates) {
        const coords = json.routes[0].geometry.coordinates.map(
          (c: number[]) => [c[1], c[0]] as LatLngTuple
        );
        if (coords.length > 0) coords[coords.length - 1] = destination;
        setRoute(coords);
      } else {
        throw new Error('Pathing failed');
      }
    } catch {
      setError(true);
      setRoute([origin, destination]);
    }
  }, [destination, origin]);

  useEffect(() => {
    if (mounted) fetchRoute();
  }, [fetchRoute, mounted]);

  useEffect(() => {
    if (progress >= 100) {
      onProgressComplete?.();
      return;
    }
    if (route.length === 0) return;

    const interval = setInterval(() => {
      setProgress((prev) => {
        const next = prev + 0.25;
        return next >= 100 ? 100 : next;
      });
    }, 150);

    return () => clearInterval(interval);
  }, [route, progress, onProgressComplete]);

  const currentPos = useMemo((): LatLngTuple => {
    if (route.length === 0) return origin;
    if (progress >= 100) return destination;

    const totalSegments = route.length - 1;
    const decimalIndex = (progress / 100) * totalSegments;
    const index = Math.floor(decimalIndex);
    const fraction = decimalIndex - index;

    if (index >= totalSegments) return destination;

    const start = route[index];
    const end = route[index + 1];

    return [
      start[0] + (end[0] - start[0]) * fraction,
      start[1] + (end[1] - start[1]) * fraction,
    ];
  }, [route, progress, destination, origin]);

  const icons = useMemo(() => {
    if (!mounted || typeof window === 'undefined') return null;
    return {
      rider: L.divIcon({
        html: `<div class="relative flex items-center justify-center"><div class="absolute inset-0 animate-ping rounded-full bg-[#556B2F]/35 scale-125"></div><div style="font-size: 24px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.18));">🛵</div></div>`,
        className: 'bg-transparent',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      }),
      shop: L.divIcon({
        html: `<div style="font-size: 20px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.18));">🏪</div>`,
        className: 'bg-transparent',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      }),
      destination: L.divIcon({
        html: `<div style="font-size: 20px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.18));">🏠</div>`,
        className: 'bg-transparent',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      }),
    };
  }, [mounted]);

  if (!mounted || !icons) return null;

  const currentRouteIndex = Math.floor(((route.length - 1) * progress) / 100);
  const activeTileUrl = TILE_URLS[tileIndex] || TILE_URLS[0];

  return (
    <div className="w-full space-y-3 font-sans">
      <div className="relative z-0 h-[220px] w-full overflow-hidden rounded-2xl border-2 border-[#394d22]/30 shadow-sm">
        <MapContainer
          center={origin}
          zoom={13}
          zoomControl={false}
          attributionControl={false}
          style={{ height: '100%', width: '100%', background: '#eef3e2' }}
        >
          <TileLayer
            key={activeTileUrl}
            url={activeTileUrl}
            eventHandlers={{
              tileerror: () => {
                setTileIndex((prev) => (prev + 1 < TILE_URLS.length ? prev + 1 : prev));
              },
            }}
          />

          {route.length > 0 && (
            <>
              <MapController route={route} />
              <Polyline
                positions={route.slice(0, currentRouteIndex + 1)}
                pathOptions={{ color: '#556B2F', weight: 4, lineCap: 'round', opacity: 0.92 }}
              />
              <Polyline
                positions={route.slice(currentRouteIndex)}
                pathOptions={{ color: '#de5b2d', weight: 3, dashArray: '6, 8', opacity: 0.55 }}
              />
            </>
          )}

          <Marker position={origin} icon={icons.shop} />
          <Marker position={destination} icon={icons.destination} />
          <Marker position={currentPos} icon={icons.rider} />
        </MapContainer>

        <div className="absolute top-3 left-3 z-[1000]">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#394d22]/25 bg-[#FFFDF5]/95 px-2.5 py-1 shadow-sm backdrop-blur-md">
            <div
              className={`h-2 w-2 rounded-full ${
                error ? 'bg-[#de5b2d]' : 'animate-pulse bg-[#556B2F]'
              }`}
            />
            <span className="font-mono text-[9px] font-bold tracking-wider text-[#394d22] uppercase">
              {error ? 'Offline Mode' : 'Live Tracking'}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border-2 border-[#394d22]/20 bg-[#FFFDF5] p-4 shadow-sm">
        <div className="mb-2.5 flex items-end justify-between">
          <div className="space-y-0.5">
            <span className="block font-mono text-[10px] font-bold tracking-wider text-[#de5b2d] uppercase">
              GreenBasket Route
            </span>
            <p className="max-w-[200px] truncate text-xs font-medium text-[#2b2a16]/80">
              {address || 'Locating delivery address...'}
            </p>
          </div>
          <div className="text-right">
            <span className="font-mono text-xs font-extrabold text-[#556B2F]">
              {Math.floor(progress)}%
            </span>
          </div>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full border border-[#394d22]/20 bg-[#eef3e2] p-0.5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#556B2F] to-[#de5b2d] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}