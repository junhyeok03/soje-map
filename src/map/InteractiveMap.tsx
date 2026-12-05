import { useEffect, useRef, useState } from "react";
import type {
  Circle as LeafletCircle,
  Map as LeafletMap,
  Marker as LeafletMarker,
  Polyline as LeafletPolyline,
} from "leaflet";
import { distanceMeters, type LatLng } from "./arrival";
import type { Era, SojeLocation } from "./locations";

// SOJE 디자인 시스템 마커(soje.css .sj-marker). 근대=꽉 찬 원, 현대=핀, 미래=점선 원.
const MARKER_SHAPES: Record<Era, { path: string; fill: string; inner: string; tipY: number }> = {
  past: {
    path: "M20 7a13 13 0 1 0 0 26 13 13 0 0 0 0-26z",
    fill: "sj-mk-modern",
    inner: '<circle cx="20" cy="20" r="4.5" class="sj-mk-inner"/>',
    tipY: 20,
  },
  present: {
    path: "M20 37s-12-10.6-12-20a12 12 0 0 1 24 0c0 9.4-12 20-12 20z",
    fill: "sj-mk-contemporary",
    inner: '<circle cx="20" cy="17" r="4.5" class="sj-mk-inner"/>',
    tipY: 37, // 현대 핀은 좌표가 핀 끝
  },
  future: {
    path: "M20 7.5a12.5 12.5 0 1 0 0 25 12.5 12.5 0 0 0 0-25z",
    fill: "sj-mk-future",
    inner: '<circle cx="20" cy="20" r="3.5" class="sj-mk-future-inner"/>',
    tipY: 20,
  },
};

function markerIcon(
  L: LeafletModule,
  location: SojeLocation,
  era: Era,
  selected: boolean,
  visited: boolean,
  dimmed: boolean,
) {
  const shape = MARKER_SHAPES[era];
  const size = selected ? 40 : 28; // --marker-selected / --marker-default
  const ring = selected
    ? `<path d="${shape.path}" fill="none" stroke-width="9" stroke-linejoin="round" style="stroke: var(--marker-ring)"/>` +
      `<path d="${shape.path}" fill="none" stroke-width="5" stroke-linejoin="round" style="stroke: var(--white)"/>`
    : "";
  // 지도가이드: 선택 > 방문(60%) > 다른 마커가 선택됐을 때만 흐리게(35%)
  const state = selected
    ? " sj-marker-selected"
    : visited
      ? " sj-marker-visited"
      : dimmed
        ? " sj-marker-dimmed"
        : "";
  return L.divIcon({
    className: "soje-marker",
    html:
      `<span class="sj-marker${state}"><svg viewBox="0 0 40 40" aria-hidden="true">${ring}` +
      `<path d="${shape.path}" class="${shape.fill}"/>${shape.inner}</svg>` +
      (selected ? `<span class="sj-marker-label">${location.shortName}</span>` : "") +
      `</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, (size * shape.tipY) / 40],
  });
}

type LeafletModule = typeof import("leaflet");

type InteractiveMapProps = {
  locations: SojeLocation[];
  activeId: string | null;
  activeEra: Era;
  onSelect: (id: string | null) => void;
  visitedIds: ReadonlySet<string>;
  userPosition: LatLng | null;
  userAccuracy: number | null;
  userDraggable: boolean;
  onUserMove: (position: LatLng) => void;
  guidePath: LatLng[] | null;
  startPoint: { name: string; coordinates: LatLng } | null;
};

// 이 거리 안에 있을 때만 내 위치가 보이도록 지도 범위를 넓힌다 (멀리서 켠 GPS 제외)
const FIT_USER_WITHIN_METERS = 2000;

export function InteractiveMap({
  locations,
  activeId,
  activeEra,
  onSelect,
  visitedIds,
  userPosition,
  userAccuracy,
  userDraggable,
  onUserMove,
  guidePath,
  startPoint,
}: InteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const markerRefs = useRef(new Map<string, LeafletMarker>());
  const userMarkerRef = useRef<LeafletMarker | null>(null);
  const accuracyCircleRef = useRef<LeafletCircle | null>(null);
  const guideLineRef = useRef<LeafletPolyline | null>(null);
  const startMarkerRef = useRef<LeafletMarker | null>(null);
  const onSelectRef = useRef(onSelect);
  const onUserMoveRef = useRef(onUserMove);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    onUserMoveRef.current = onUserMove;
  }, [onUserMove]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let disposed = false;
    const markers = markerRefs.current;

    async function createMap() {
      const L = await import("leaflet");
      if (disposed || !containerRef.current) return;
      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: [36.33655, 127.43705],
        zoom: 17,
        minZoom: 14,
        maxZoom: 19,
        zoomControl: false,
        scrollWheelZoom: true,
        attributionControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(map);

      L.control.zoom({ position: "topright" }).addTo(map);
      // 지도의 빈 곳을 누르면 선택을 푼다 (마커 클릭은 지도 click으로 번지지 않는다)
      map.on("click", () => onSelectRef.current(null));

      L.polyline(
        locations.map((location) => location.coordinates),
        {
          color: "#815b43", // --route-line
          weight: 4,
          opacity: 0.6,
          dashArray: "5 10",
          lineCap: "round",
        },
      ).addTo(map);

      locations.forEach((location) => {
        // 아이콘 모양은 아래 마커 상태 effect가 정한다.
        const marker = L.marker(location.coordinates, {
          icon: L.divIcon({ className: "soje-marker" }),
          title: `${location.order}. ${location.name}`,
          riseOnHover: true,
          keyboard: true,
        }).addTo(map);

        marker.on("click", () => onSelectRef.current(location.id));
        markers.set(location.id, marker);
      });

      map.fitBounds(
        L.latLngBounds(locations.map((location) => location.coordinates)),
        { padding: [72, 72], maxZoom: 17 },
      );

      mapRef.current = map;
      setMapReady(true);
      window.setTimeout(() => map.invalidateSize(), 0);
    }

    createMap();

    return () => {
      disposed = true;
      markers.clear();
      userMarkerRef.current = null;
      accuracyCircleRef.current = null;
      guideLineRef.current = null;
      startMarkerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [locations]);

  useEffect(() => {
    const L = leafletRef.current;
    if (!mapReady || !L) return;
    locations.forEach((location) => {
      const marker = markerRefs.current.get(location.id);
      if (!marker) return;
      const selected = location.id === activeId;
      marker.setIcon(
        markerIcon(
          L,
          location,
          activeEra,
          selected,
          visitedIds.has(location.id),
          activeId !== null,
        ),
      );
      marker.setZIndexOffset(selected ? 500 : 0);
    });
  }, [mapReady, locations, activeId, activeEra, visitedIds]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    if (!userPosition) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      accuracyCircleRef.current?.remove();
      accuracyCircleRef.current = null;
      return;
    }

    if (!userMarkerRef.current) {
      const marker = L.marker(userPosition, {
        icon: L.divIcon({
          className: "user-marker",
          html: '<span class="user-dot"></span>',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
        title: "내 위치",
        zIndexOffset: 1000,
        keyboard: false,
      }).addTo(map);
      marker.on("drag", () => {
        const { lat, lng } = marker.getLatLng();
        onUserMoveRef.current([lat, lng]);
      });
      userMarkerRef.current = marker;

      const nearest = Math.min(
        ...locations.map((location) =>
          distanceMeters(userPosition, location.coordinates),
        ),
      );
      if (
        nearest <= FIT_USER_WITHIN_METERS &&
        !map.getBounds().pad(-0.15).contains(userPosition)
      ) {
        map.fitBounds(
          L.latLngBounds(locations.map((location) => location.coordinates)).extend(
            userPosition,
          ),
          {
            paddingTopLeft: [40, 190],
            paddingBottomRight: [40, 90],
            maxZoom: 17,
          },
        );
      }
    } else {
      userMarkerRef.current.setLatLng(userPosition);
    }

    if (userAccuracy !== null) {
      if (!accuracyCircleRef.current) {
        accuracyCircleRef.current = L.circle(userPosition, {
          radius: userAccuracy,
          color: "#815b43", // --location-dot
          weight: 1,
          fillOpacity: 0.12,
          interactive: false,
        }).addTo(map);
      } else {
        accuracyCircleRef.current
          .setLatLng(userPosition)
          .setRadius(userAccuracy);
      }
    } else {
      accuracyCircleRef.current?.remove();
      accuracyCircleRef.current = null;
    }
  }, [mapReady, userPosition, userAccuracy, locations]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    if (!guidePath || guidePath.length < 2) {
      guideLineRef.current?.remove();
      guideLineRef.current = null;
      return;
    }

    const points = guidePath;
    if (!guideLineRef.current) {
      guideLineRef.current = L.polyline(points, {
        className: "guide-line",
        color: "#815b43", // --route-line
        weight: 3,
        opacity: 0.9,
        dashArray: "2 8",
        lineCap: "round",
        interactive: false,
      }).addTo(map);
    } else {
      guideLineRef.current.setLatLngs(points);
    }
  }, [mapReady, guidePath]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    startMarkerRef.current?.remove();
    startMarkerRef.current = null;
    if (!startPoint) return;

    startMarkerRef.current = L.marker(startPoint.coordinates, {
      icon: L.divIcon({
        className: "start-marker",
        html: `<span>${startPoint.name}</span>`,
        iconSize: [56, 24],
        iconAnchor: [28, 34],
      }),
      interactive: false,
      keyboard: false,
    }).addTo(map);
  }, [mapReady, startPoint]);

  useEffect(() => {
    const marker = userMarkerRef.current;
    if (!marker?.dragging) return;
    if (userDraggable) marker.dragging.enable();
    else marker.dragging.disable();
    marker.getElement()?.classList.toggle("is-draggable", userDraggable);
  }, [userDraggable, userPosition, mapReady]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const activeLocation = locations.find((location) => location.id === activeId);
    if (!activeLocation || !L || !map) return;
    // 모바일은 바텀시트가 지도 아래 절반을 덮으므로 마커를 위쪽 절반 가운데로 옮긴다
    const sheetInset = window.matchMedia("(max-width: 767px)").matches
      ? map.getSize().y / 2
      : 0;
    const point = activeLocation.coordinates;
    map.flyToBounds(L.latLngBounds([point, point]), {
      paddingBottomRight: [0, sheetInset],
      maxZoom: 17,
      duration: 0.75,
    });
  }, [activeId, locations, mapReady]);

  return (
    <div
      ref={containerRef}
      className="leaflet-stage"
      role="application"
      aria-label="소제동 역사 장소 인터랙티브 지도"
    />
  );
}
