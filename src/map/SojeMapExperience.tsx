import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  Flag,
  Footprints,
  Image as ImageIcon,
  LocateFixed,
  MapPin,
  MapPinned,
  Navigation,
  Route,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  bearingDegrees,
  compassLabel,
  distanceMeters,
  estimateWalkMinutes,
  formatDistance,
  googleDirectionsUrl,
  isAccurateEnough,
  kakaoDirectionsUrl,
  resolveArrivalZone,
  routeToward,
  withDirectionParticle,
  type DirectionsOrigin,
  type LatLng,
} from "./arrival";
import { InteractiveMap } from "./InteractiveMap";
import {
  ERA_LABELS,
  SOJE_LOCATIONS,
  WALK_START,
  type Era,
} from "./locations";
import { useWalkTracker, type WalkStatus } from "./useWalkTracker";
import { WALK_ROUTES } from "./walkRoutes";

const ERA_ORDER: Era[] = ["past", "present", "future"];

const ERA_BADGE: Record<Era, string> = {
  past: "sj-badge-modern",
  present: "sj-badge-contemporary",
  future: "sj-badge-future",
};

// soje.css 범례 마크업(근대=원, 현대=핀, 미래=점선 원)
const LEGEND_SHAPES = {
  past: {
    path: "M20 7a13 13 0 1 0 0 26 13 13 0 0 0 0-26z",
    fill: "sj-mk-modern",
    inner: <circle cx="20" cy="20" r="4.5" className="sj-mk-inner" />,
  },
  present: {
    path: "M20 37s-12-10.6-12-20a12 12 0 0 1 24 0c0 9.4-12 20-12 20z",
    fill: "sj-mk-contemporary",
    inner: <circle cx="20" cy="17" r="4.5" className="sj-mk-inner" />,
  },
  future: {
    path: "M20 7.5a12.5 12.5 0 1 0 0 25 12.5 12.5 0 0 0 0-25z",
    fill: "sj-mk-future",
    inner: <circle cx="20" cy="20" r="3.5" className="sj-mk-future-inner" />,
  },
};

type SheetState = "peek" | "half" | "full";
const SHEET_ORDER: SheetState[] = ["peek", "half", "full"];
const SHEET_LABEL: Record<SheetState, string> = {
  peek: "조금",
  half: "절반",
  full: "전체",
};

// 1차 리서치의 사용자 여정(대전역 하차 → 도보 진입)에 맞춰 시연은 대전역에서 출발한다.
const SIM_START: LatLng = WALK_START.coordinates;

// 이보다 멀면 도보 시간 대신 직선거리만 보여준다 (예: 학교에서 켠 현장 모드)
const WALKABLE_GUIDE_METERS = 2000;

const GPS_STATUS_TEXT: Partial<Record<WalkStatus, string>> = {
  locating: "현재 위치를 찾는 중입니다",
  denied: "위치 권한이 거부되었습니다. 시연 모드로 체험해 보세요.",
  unavailable: "위치를 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.",
  unsupported: "이 기기는 위치 기능을 지원하지 않습니다.",
};

export function SojeMapExperience() {
  // null이면 장소 목록, 값이 있으면 장소 상세 (지도가이드 상호작용 1·2)
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState>("peek");
  const dragStartY = useRef<number | null>(null);
  const [activeEra, setActiveEra] = useState<Era>("present");
  const [visitedIds, setVisitedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  // 한 번 걷는 동안 여러 장소를 지나면 도착 카드를 차례로 보여준다.
  const [arrivalQueue, setArrivalQueue] = useState<string[]>([]);
  const arrivalId = arrivalQueue[0] ?? null;
  const zoneIdRef = useRef<string | null>(null);
  const visitedRef = useRef<ReadonlySet<string>>(visitedIds);

  const handlePosition = useCallback(
    (position: LatLng, accuracy: number | null) => {
      if (!isAccurateEnough(accuracy)) return;

      const nextZone = resolveArrivalZone(
        zoneIdRef.current,
        position,
        SOJE_LOCATIONS,
      );
      if (nextZone === zoneIdRef.current) return;
      zoneIdRef.current = nextZone;

      if (nextZone && !visitedRef.current.has(nextZone)) {
        const nextVisited = new Set(visitedRef.current).add(nextZone);
        visitedRef.current = nextVisited;
        setVisitedIds(nextVisited);
        setArrivalQueue((queue) => [...queue, nextZone]);
      }
    },
    [],
  );

  const walk = useWalkTracker(SIM_START, handlePosition);

  const resetVisits = useCallback(() => {
    zoneIdRef.current = null;
    visitedRef.current = new Set();
    setVisitedIds(visitedRef.current);
    setArrivalQueue([]);
  }, []);

  const startWalk = useCallback(
    (mode: "gps" | "sim") => {
      resetVisits();
      if (mode === "gps") walk.startGps();
      else walk.startSim();
    },
    [resetVisits, walk],
  );

  const nextTarget = SOJE_LOCATIONS.find(
    (location) => !visitedIds.has(location.id),
  );
  const nextDistance =
    walk.position && nextTarget
      ? distanceMeters(walk.position, nextTarget.coordinates)
      : null;
  const arrivalLocation = SOJE_LOCATIONS.find(
    (location) => location.id === arrivalId,
  );
  const allVisited = visitedIds.size === SOJE_LOCATIONS.length;
  const showCompletion = allVisited && arrivalQueue.length === 1;
  const lowAccuracy =
    walk.mode === "gps" &&
    walk.status === "tracking" &&
    !isAccurateEnough(walk.accuracy);
  const guideText =
    walk.position && nextTarget && nextDistance !== null
      ? `${nextTarget.shortName} · ${compassLabel(
          bearingDegrees(walk.position, nextTarget.coordinates),
        )} 직선 ${formatDistance(nextDistance)}${
          nextDistance <= WALKABLE_GUIDE_METERS
            ? ` · 도보 약 ${estimateWalkMinutes(nextDistance)}분`
            : ""
        }`
      : null;
  // 다음 장소까지 실제 도보 경로 (경로에서 멀면 직선)
  const walkPath =
    walk.position && nextTarget
      ? routeToward(
          walk.position,
          nextTarget.coordinates,
          WALK_ROUTES[nextTarget.id],
        )
      : null;
  const startsAtStation =
    walk.mode === "sim" &&
    visitedIds.size === 0 &&
    walk.position !== null &&
    distanceMeters(walk.position, WALK_START.coordinates) < 15;

  // 지도의 회색 점(시연 위치 또는 정확한 GPS 위치)을 길찾기 출발지로 쓴다.
  const directionsOrigin: DirectionsOrigin | undefined =
    walk.position &&
    (walk.mode === "sim" || (walk.mode === "gps" && !lowAccuracy))
      ? { name: "내 위치", coordinates: walk.position }
      : undefined;

  const openArrivalPast = useCallback(() => {
    if (!arrivalId) return;
    setActiveId(arrivalId);
    setActiveEra("past");
    setSheet("half");
    setArrivalQueue((queue) => queue.slice(1));
  }, [arrivalId]);

  const closeArrival = useCallback(() => {
    setArrivalQueue((queue) => queue.slice(1));
  }, []);

  const activeLocation = useMemo(
    () => SOJE_LOCATIONS.find((location) => location.id === activeId) ?? null,
    [activeId],
  );

  const selectLocation = useCallback((id: string | null) => {
    setActiveId(id);
    setSheet(id ? "half" : "peek");
  }, []);

  // 모바일 바텀시트: 손잡이를 위/아래로 끌면 한 단계씩, 짧게 누르면 다음 단계로.
  // shortcut: 손가락을 따라 시트가 움직이지는 않고 놓을 때 단계가 바뀐다. 실제 끌림 효과가 필요하면 pointermove로 높이를 따라가게 한다.
  const stepSheet = (direction: 1 | -1 | 0) => {
    setSheet((current) => {
      const index = SHEET_ORDER.indexOf(current);
      if (direction === 0) return SHEET_ORDER[(index + 1) % SHEET_ORDER.length];
      const next = Math.min(Math.max(index + direction, 0), SHEET_ORDER.length - 1);
      return SHEET_ORDER[next];
    });
  };

  const eraContent = activeLocation?.eras[activeEra];

  const legend = (className: string) => (
    <div className={`sj-legend ${className}`} role="list" aria-label="시대 범례">
      {ERA_ORDER.map((era) => (
        <span
          key={era}
          className="sj-legend-item"
          role="listitem"
          aria-current={era === activeEra ? "true" : undefined}
        >
          <svg viewBox="6 4 28 34" aria-hidden="true">
            <path d={LEGEND_SHAPES[era].path} className={LEGEND_SHAPES[era].fill} />
            {LEGEND_SHAPES[era].inner}
          </svg>
          {ERA_LABELS[era]}
        </span>
      ))}
    </div>
  );

  return (
    <main className="map-app" data-sheet={sheet}>
      <aside className="sj-sheet map-sheet" aria-label="장소 이야기">
        <button
          type="button"
          className="sheet-grip"
          aria-label={`시트 크기 바꾸기 (지금: ${SHEET_LABEL[sheet]})`}
          onPointerDown={(event) => {
            dragStartY.current = event.clientY;
            // 손잡이 밖에서 손을 떼도 pointerup이 이 버튼으로 오게 붙잡는다
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={(event) => {
            if (dragStartY.current === null) return;
            const dy = event.clientY - dragStartY.current;
            dragStartY.current = null;
            stepSheet(Math.abs(dy) < 8 ? 0 : dy < 0 ? 1 : -1);
          }}
          onClick={(event) => {
            if (event.detail === 0) stepSheet(0); // 키보드(Enter/Space)
          }}
        >
          <span className="sj-sheet-handle" aria-hidden="true" />
        </button>

        <div className="sj-sheet-body">
          {activeLocation && eraContent ? (
            <article className="place-detail" aria-live="polite">
              <div className="detail-top">
                <button
                  type="button"
                  className="sj-iconbtn sj-iconbtn-clear sj-iconbtn-m"
                  onClick={() => selectLocation(null)}
                  aria-label="장소 목록으로"
                >
                  <ChevronLeft size={22} aria-hidden="true" />
                </button>
                <span className="sj-count">
                  {activeLocation.order} / {SOJE_LOCATIONS.length}
                </span>
              </div>

              <div className="story-heading">
                <div className="place-index">
                  <span>{String(activeLocation.order).padStart(2, "0")}</span>
                  <i />
                  <small>{activeLocation.category}</small>
                </div>
                <h2>{activeLocation.name}</h2>
                <span className="place-address">{activeLocation.address}</span>
                <p>{activeLocation.summary}</p>
              </div>

              <div className={`era-content era-${activeEra}`}>
                <div className="era-visual">
                  {eraContent.photo ? (
                    <figure className="era-photo-frame">
                      <div className="era-photo-stage">
                        <img src={eraContent.photo.src} alt={eraContent.photo.alt} />
                        {eraContent.photo.kind === "ai" ? (
                          <span className={`ai-photo-badge is-${activeEra}`}>
                            <Sparkles size={12} aria-hidden="true" />
                            {activeEra === "past" ? "AI 복원 상상도" : "AI 미래 비전"}
                          </span>
                        ) : null}
                      </div>
                      <figcaption className="photo-caption">
                        <span>
                          {eraContent.photo.capturedAt} · {eraContent.photo.usageNote}
                        </span>
                        {eraContent.photo.sourceUrl ? (
                          <a
                            href={eraContent.photo.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${eraContent.photo.credit} 사진 출처 새 창에서 열기`}
                          >
                            {eraContent.photo.credit}
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="photo-credit">
                            <Sparkles size={12} aria-hidden="true" />
                            {eraContent.photo.credit}
                          </span>
                        )}
                      </figcaption>
                    </figure>
                  ) : (
                    <div className="image-placeholder">
                      <ImageIcon size={19} aria-hidden="true" />
                      <span>{eraContent.imageLabel}</span>
                    </div>
                  )}
                </div>

                <div className="era-story">
                  <span
                    className={`sj-badge sj-badge-m sj-badge-weak ${ERA_BADGE[activeEra]}`}
                  >
                    {ERA_LABELS[activeEra]} · {eraContent.year}
                  </span>
                  <h3>{eraContent.title}</h3>
                  <p>{eraContent.description}</p>
                </div>
              </div>

              <div className="direction-links" aria-label="길찾기">
                <span>
                  <Navigation size={15} aria-hidden="true" />
                  길찾기
                </span>
                <a
                  className="sj-btn sj-btn-neutral sj-btn-weak sj-btn-s"
                  href={kakaoDirectionsUrl(
                    activeLocation.name,
                    activeLocation.coordinates,
                    directionsOrigin,
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  카카오맵
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
                <a
                  className="sj-btn sj-btn-neutral sj-btn-weak sj-btn-s"
                  href={googleDirectionsUrl(activeLocation.coordinates, directionsOrigin)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Google 지도
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
                <small className="direction-origin">
                  {directionsOrigin
                    ? walk.mode === "sim"
                      ? "출발지: 지도의 회색 점 (시연 위치)"
                      : "출발지: 현재 GPS 위치"
                    : "출발지는 지도 앱에서 정해집니다. 걸으며 체험하기를 켜면 회색 점이 출발지가 됩니다."}
                </small>
              </div>

              <div className="story-footer">
                <span>
                  <MapPinned size={17} aria-hidden="true" />
                  {activeLocation.walkMinutes === 0
                    ? "탐방 시작점"
                    : `시작점에서 도보 ${activeLocation.walkMinutes}분`}
                </span>
              </div>
            </article>
          ) : (
            <div className="place-list-view">
              <div className="list-head">
                <span className="list-kicker">
                  <Route size={15} aria-hidden="true" />
                  시범 동선 · 6개 장소 · 약 16분
                </span>
                <h1>소제동 기억 산책</h1>
                <p>
                  지도 위 마커를 눌러 소제동 철도관사촌에 남은 생활의 흔적과
                  앞으로의 모습을 만나보세요.
                </p>
                {legend("legend-in-sheet")}
              </div>
              <ul className="place-list">
                {SOJE_LOCATIONS.map((location) => (
                  <li key={location.id}>
                    <button
                      type="button"
                      className="sj-listrow sj-listrow-side-s"
                      onClick={() => selectLocation(location.id)}
                    >
                      <span className="sj-listrow-left">{location.order}</span>
                      <span className="sj-listrow-text">
                        <span className="sj-listrow-title">{location.name}</span>
                        <span className="sj-listrow-desc">{location.category}</span>
                      </span>
                      <span className="sj-listrow-right">
                        {visitedIds.has(location.id) ? (
                          <Check size={18} aria-label="방문함" />
                        ) : (
                          <ChevronRight size={18} aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </aside>

      <section className="map-stage" aria-label="소제동 지도">
        <InteractiveMap
          locations={SOJE_LOCATIONS}
          activeId={activeId}
          activeEra={activeEra}
          onSelect={selectLocation}
          visitedIds={visitedIds}
          userPosition={walk.position}
          userAccuracy={walk.mode === "gps" ? walk.accuracy : null}
          userDraggable={walk.mode === "sim"}
          onUserMove={walk.moveTo}
          guidePath={walk.mode !== "off" ? walkPath : null}
          startPoint={walk.mode === "off" ? null : WALK_START}
        />

        {/* 시대 선택: 모든 화면 크기에서 Segmented Control (디자인과 피드백: 웹·모바일 같은 컴포넌트) */}
        <div
          className="sj-seg sj-seg-fluid era-seg"
          role="radiogroup"
          aria-label="시대 선택"
        >
          {ERA_ORDER.map((era) => (
            <button
              key={era}
              type="button"
              role="radio"
              aria-checked={activeEra === era}
              className="sj-seg-item"
              onClick={() => setActiveEra(era)}
            >
              {ERA_LABELS[era]}
            </button>
          ))}
        </div>

        <div className="walk-panel" aria-label="걸으며 체험하기">
          {walk.mode === "off" ? (
            <>
              <span className="walk-title">
                <Footprints size={15} aria-hidden="true" />
                걸으며 체험하기
              </span>
              <div className="walk-actions">
                <button
                  type="button"
                  className="sj-btn sj-btn-neutral sj-btn-weak sj-btn-s"
                  onClick={() => startWalk("gps")}
                >
                  <LocateFixed size={15} aria-hidden="true" />
                  현장 모드
                </button>
                <button
                  type="button"
                  className="sj-btn sj-btn-neutral sj-btn-weak sj-btn-s"
                  onClick={() => startWalk("sim")}
                >
                  <MapPin size={15} aria-hidden="true" />
                  시연 모드
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="walk-head">
                <span className="walk-title">
                  {walk.mode === "gps" ? (
                    <LocateFixed size={15} aria-hidden="true" />
                  ) : (
                    <MapPin size={15} aria-hidden="true" />
                  )}
                  {walk.mode === "gps" ? "현장 모드" : "시연 모드"}
                </span>
                <span className="walk-progress sj-badge sj-badge-success sj-badge-weak sj-badge-s">
                  방문 {visitedIds.size} / {SOJE_LOCATIONS.length}
                </span>
                <button
                  type="button"
                  className="walk-stop sj-iconbtn sj-iconbtn-clear sj-iconbtn-s"
                  onClick={walk.stop}
                  aria-label="체험 종료"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
              <p className="walk-status" aria-live="polite">
                {GPS_STATUS_TEXT[walk.status] ??
                  (lowAccuracy
                    ? `위치 정확도가 낮아요 (±${Math.round(walk.accuracy ?? 0)}m). 트인 곳으로 이동해 주세요.`
                    : allVisited
                      ? "6곳을 모두 방문했습니다"
                      : "")}
              </p>
              {!GPS_STATUS_TEXT[walk.status] && !allVisited && guideText ? (
                <p className="walk-guide">
                  <Navigation size={14} aria-hidden="true" />
                  <span>
                    {startsAtStation ? <small>{WALK_START.name}에서 출발</small> : null}
                    <small>다음 장소</small>
                    {guideText}
                  </span>
                </p>
              ) : null}
              {walk.mode === "sim" ? (
                <p className="walk-hint">회색 점을 끌어 위치를 옮길 수 있어요</p>
              ) : null}
              {walk.mode === "sim" && nextTarget ? (
                <button
                  type="button"
                  className="walk-next sj-btn sj-btn-brand sj-btn-weak sj-btn-s"
                  onClick={() => walkPath && walk.walkAlong(walkPath)}
                  disabled={walk.walking}
                >
                  <Footprints size={15} aria-hidden="true" />
                  {walk.walking ? "걷는 중…" : `${withDirectionParticle(nextTarget.shortName)} 걷기`}
                </button>
              ) : null}
            </>
          )}
        </div>

        {legend("sj-legend-col legend-on-map")}

        {arrivalLocation ? (
          <div
            className="arrival-card"
            role="dialog"
            aria-live="assertive"
            aria-labelledby="arrival-title"
          >
            <button
              type="button"
              className="arrival-close sj-iconbtn sj-iconbtn-clear sj-iconbtn-s"
              onClick={closeArrival}
              aria-label="도착 안내 닫기"
            >
              <X size={16} aria-hidden="true" />
            </button>
            <span className="arrival-kicker">
              {showCompletion ? (
                <Flag size={14} aria-hidden="true" />
              ) : (
                <MapPin size={14} aria-hidden="true" />
              )}
              도착 · {String(arrivalLocation.order).padStart(2, "0")}{" "}
              {arrivalLocation.name}
            </span>
            <h3 id="arrival-title">{arrivalLocation.arrival.headline}</h3>
            <p>{arrivalLocation.arrival.message}</p>
            {showCompletion ? (
              <p className="arrival-complete">
                <Check size={14} aria-hidden="true" />
                소제동 기억 산책 6곳을 모두 걸었습니다.
              </p>
            ) : null}
            <button
              type="button"
              className="sj-btn sj-btn-brand sj-btn-fill sj-btn-m sj-btn-block"
              onClick={openArrivalPast}
            >
              <Clock3 size={15} aria-hidden="true" />
              이 자리의 근대 보기
            </button>
          </div>
        ) : null}
      </section>
    </main>
  );
}
