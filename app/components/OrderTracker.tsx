'use client';

import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

type LatLngTuple = [number, number];

interface OrderTrackerProps {
  address?: string;
  origin?: LatLngTuple;
  destination: LatLngTuple;
  onProgressComplete?: () => void;
  initialProgress?: number;
  orderStatus?: string;
  approvalStatus?: string;
  paymentMethod?: string;
  paymentStatus?: string;
}

const DEFAULT_ORIGIN: LatLngTuple = [24.3636, 88.6084];

const TILE_URLS = [
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
];

function isValidCoord(coord: unknown): coord is LatLngTuple {
  return (
    Array.isArray(coord) &&
    coord.length === 2 &&
    typeof coord[0] === 'number' &&
    typeof coord[1] === 'number' &&
    Number.isFinite(coord[0]) &&
    Number.isFinite(coord[1]) &&
    !(coord[0] === 0 && coord[1] === 0)
  );
}

export default function OrderTracker({
  address,
  origin = DEFAULT_ORIGIN,
  destination,
  onProgressComplete,
  initialProgress = 0,
  orderStatus = 'pending',
  approvalStatus = 'pending',
  paymentMethod = 'cod',
  paymentStatus = 'unpaid',
}: OrderTrackerProps) {
  const normalizedStatus = String(orderStatus || 'pending').toLowerCase().trim();
  const normalizedApproval = String(approvalStatus || 'pending').toLowerCase().trim();
  const normalizedPayMethod = String(paymentMethod || 'cod').toLowerCase().trim();
  const normalizedPayStatus = String(paymentStatus || 'unpaid').toLowerCase().trim();

  const isPendingApproval =
    normalizedStatus === 'pending' || normalizedApproval === 'pending';
  const isDisapproved =
    normalizedStatus === 'disapproved' || normalizedApproval === 'disapproved';
  const isCancelled = normalizedStatus === 'cancelled' || normalizedStatus === 'canceled';
  const isAwaitingPayment =
    normalizedApproval === 'approved' &&
    normalizedPayMethod === 'stripe' &&
    normalizedPayStatus !== 'paid';

  const isFrozen = isPendingApproval || isDisapproved || isCancelled || isAwaitingPayment;

  const safeOrigin: LatLngTuple = isValidCoord(origin) ? origin : DEFAULT_ORIGIN;
  const safeDestination: LatLngTuple = isValidCoord(destination) ? destination : safeOrigin;

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const tileIndexRef = useRef(0);
  const shopMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const riderMarkerRef = useRef<L.Marker | null>(null);
  const doneLineRef = useRef<L.Polyline | null>(null);
  const todoLineRef = useRef<L.Polyline | null>(null);
  const hasFittedBoundsRef = useRef(false);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onProgressComplete);

  useEffect(() => {
    onCompleteRef.current = onProgressComplete;
  }, [onProgressComplete]);

  const [route, setRoute] = useState<LatLngTuple[]>([]);
  const [progress, setProgress] = useState<number>(
    isFrozen ? 0 : Math.max(0, Math.min(100, Number(initialProgress) || 0))
  );
  const [error, setError] = useState(false);

  useEffect(() => {
    if (isFrozen) {
      setProgress(0);
      completedRef.current = false;
      return;
    }
    const clamped = Math.max(0, Math.min(100, Number(initialProgress) || 0));
    setProgress(clamped);
  }, [initialProgress, isFrozen]);

  const fetchRoute = useCallback(async () => {
    if (safeDestination[0] === safeOrigin[0] && safeDestination[1] === safeOrigin[1]) {
      setRoute([safeOrigin]);
      return;
    }

    try {
      setError(false);
      const url = `https://router.project-osrm.org/route/v1/driving/${safeOrigin[1]},${safeOrigin[0]};${safeDestination[1]},${safeDestination[0]}?overview=full&geometries=geojson`;
      const res = await fetch(url);
      const json = await res.json();

      if (json?.code === 'Ok' && json?.routes?.[0]?.geometry?.coordinates?.length) {
        const coords: LatLngTuple[] = json.routes[0].geometry.coordinates.map(
          (c: number[]) => [c[1], c[0]] as LatLngTuple
        );
        coords[coords.length - 1] = safeDestination;
        setRoute(coords);
      } else {
        throw new Error('Pathing failed');
      }
    } catch {
      setError(true);
      setRoute([safeOrigin, safeDestination]);
    }
  }, [safeOrigin, safeDestination]);

  useEffect(() => {
    hasFittedBoundsRef.current = false;
    void fetchRoute();
  }, [fetchRoute]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    const leafEl = container as HTMLDivElement & { _leaflet_id?: number };
    if (leafEl._leaflet_id) {
      delete leafEl._leaflet_id;
    }

    const map = L.map(container, {
      center: safeOrigin,
      zoom: 13,
      zoomControl: false,
      attributionControl: false,
    });

    const tileLayer = L.tileLayer(TILE_URLS[0], { maxZoom: 19 });
    tileLayer.on('tileerror', () => {
      const nextIdx = tileIndexRef.current + 1;
      if (nextIdx < TILE_URLS.length) {
        tileIndexRef.current = nextIdx;
        tileLayer.setUrl(TILE_URLS[nextIdx]);
      }
    });
    tileLayer.addTo(map);

    const shopIcon = L.divIcon({
      html: `<div style="font-size: 20px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.18));">🏪</div>`,
      className: 'bg-transparent',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    const destIcon = L.divIcon({
      html: `<div style="font-size: 20px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.18));">🏠</div>`,
      className: 'bg-transparent',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    const riderIcon = L.divIcon({
      html: `<div class="relative flex items-center justify-center"><div style="font-size: 24px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.18));">🛵</div></div>`,
      className: 'bg-transparent',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    const shopMarker = L.marker(safeOrigin, { icon: shopIcon }).addTo(map);
    const destMarker = L.marker(safeDestination, { icon: destIcon }).addTo(map);
    const riderMarker = L.marker(safeOrigin, { icon: riderIcon }).addTo(map);

    const doneLine = L.polyline([], {
      color: '#556B2F',
      weight: 4,
      lineCap: 'round',
      opacity: 0.92,
    }).addTo(map);

    const todoLine = L.polyline([], {
      color: '#de5b2d',
      weight: 3,
      dashArray: '6, 8',
      opacity: 0.55,
    }).addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    shopMarkerRef.current = shopMarker;
    destMarkerRef.current = destMarker;
    riderMarkerRef.current = riderMarker;
    doneLineRef.current = doneLine;
    todoLineRef.current = todoLine;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 50);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      shopMarkerRef.current = null;
      destMarkerRef.current = null;
      riderMarkerRef.current = null;
      doneLineRef.current = null;
      todoLineRef.current = null;
      if (leafEl._leaflet_id) {
        delete leafEl._leaflet_id;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isFrozen) return;
    if (progress >= 100) {
      if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current?.();
      }
      return;
    }
    if (route.length === 0) return;

    const interval = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + 0.25;
        return next >= 100 ? 100 : next;
      });
    }, 150);

    return () => window.clearInterval(interval);
  }, [route.length, progress, isFrozen]);

  const currentPos = useMemo((): LatLngTuple => {
    if (isFrozen || route.length === 0) return safeOrigin;
    if (progress >= 100) return safeDestination;

    const totalSegments = route.length - 1;
    if (totalSegments <= 0) return safeDestination;

    const decimalIndex = (progress / 100) * totalSegments;
    const index = Math.floor(decimalIndex);
    const fraction = decimalIndex - index;

    if (index >= totalSegments) return safeDestination;

    const start = route[index];
    const end = route[index + 1];

    return [
      start[0] + (end[0] - start[0]) * fraction,
      start[1] + (end[1] - start[1]) * fraction,
    ];
  }, [route, progress, safeDestination, safeOrigin, isFrozen]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    shopMarkerRef.current?.setLatLng(safeOrigin);
    destMarkerRef.current?.setLatLng(safeDestination);
    riderMarkerRef.current?.setLatLng(currentPos);

    if (route.length >= 2) {
      const idx = Math.max(
        0,
        Math.min(route.length - 1, Math.floor(((route.length - 1) * progress) / 100))
      );
      doneLineRef.current?.setLatLngs(route.slice(0, idx + 1));
      todoLineRef.current?.setLatLngs(route.slice(idx));

      if (!hasFittedBoundsRef.current) {
        hasFittedBoundsRef.current = true;
        const bounds = L.latLngBounds(route);
        map.fitBounds(bounds, {
          padding: [40, 40],
          maxZoom: 16,
          animate: false,
        });
      }
    }
  }, [route, progress, currentPos, safeOrigin, safeDestination]);

  const badgeLabel = isPendingApproval
    ? 'Pending Approval'
    : isAwaitingPayment
      ? 'Pay to Dispatch'
      : isDisapproved
        ? 'Disapproved'
        : isCancelled
          ? 'Cancelled'
          : error
            ? 'Offline Mode'
            : 'Live Tracking';

  const statusSubtitle = isPendingApproval
    ? 'Awaiting Manager Approval'
    : isAwaitingPayment
      ? 'Approved — Awaiting Stripe Payment'
      : 'GreenBasket Route';

  return (
    <div className="w-full space-y-3 font-sans">
      <div className="relative z-0 h-[220px] w-full overflow-hidden rounded-2xl border-2 border-[#394d22]/30 bg-[#eef3e2] shadow-sm">
        <div ref={mapContainerRef} className="h-full w-full" />

        <div className="absolute top-3 left-3 z-[1000]">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#394d22]/25 bg-[#FFFDF5]/95 px-2.5 py-1 shadow-sm backdrop-blur-md">
            <div
              className={`h-2 w-2 rounded-full ${
                isPendingApproval || isAwaitingPayment
                  ? 'bg-[#b45309]'
                  : isDisapproved || isCancelled || error
                    ? 'bg-[#9b2c2c]'
                    : 'animate-pulse bg-[#556B2F]'
              }`}
            />
            <span className="font-mono text-[9px] font-bold tracking-wider text-[#394d22] uppercase">
              {badgeLabel}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border-2 border-[#394d22]/20 bg-[#FFFDF5] p-4 shadow-sm">
        <div className="mb-2.5 flex items-end justify-between">
          <div className="space-y-0.5">
            <span className="block font-mono text-[10px] font-bold tracking-wider text-[#de5b2d] uppercase">
              {statusSubtitle}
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