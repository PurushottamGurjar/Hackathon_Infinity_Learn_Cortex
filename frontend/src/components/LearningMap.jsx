import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import MissionNode from './MissionNode';
import Traveler from './Traveler';
import { useTheme } from '../themes/ThemeContext';

const MIN_GAP_X = 230;
const SIDE_PAD = 100;
/** Low amplitude so the path stays a gentle wave inside one viewport. */
const WAVE = 22;
/** Stars sit above the gem — keep modest so the band can stay centered. */
const TOP_PAD = 40;
/** Room for realm + title + minutes under trough nodes (no vertical scroll). */
const BOTTOM_PAD = 128;
const MAP_BAND = 150;

function sidePadForCount(count, viewportW) {
  if (viewportW <= 0) return SIDE_PAD;
  if (count <= 2) return 72;
  if (count <= 3) return Math.max(80, Math.round(viewportW * 0.08));
  if (count <= 4) return Math.max(88, Math.round(viewportW * 0.06));
  return SIDE_PAD;
}

export default function LearningMap({
  missions,
  selectedId,
  onSelect,
  travel,
  conqueringId,
  realmNames,
  nodeImages,
}) {
  const { theme } = useTheme();
  const names = realmNames ?? theme.realmNames;
  const images = nodeImages ?? theme.nodeImages;
  const mapRef = useRef(null);
  const nodesRef = useRef(null);
  const scrollRef = useRef(null);
  const [pathD, setPathD] = useState('');
  const [viewBox, setViewBox] = useState('0 0 900 320');
  const [didScroll, setDidScroll] = useState(false);
  const [viewportW, setViewportW] = useState(0);

  const isInfinity = theme.id === 'infinity';
  const count = Math.max(1, missions.length);
  const mapHeight = TOP_PAD + MAP_BAND + BOTTOM_PAD;
  const measured = viewportW > 0 ? viewportW : 900;
  const sidePad = sidePadForCount(count, measured);

  // 2 topics: compact centered path (~pair gap), not edge-to-edge
  const pairWidth = Math.min(
    measured,
    Math.max(420, Math.round(measured * 0.58)),
  );
  const minScrollWidth =
    count <= 1
      ? measured
      : count === 2
        ? pairWidth
        : sidePad * 2 + (count - 1) * MIN_GAP_X;
  const mapWidth =
    count === 2 ? pairWidth : Math.max(measured, minScrollWidth);
  const centerNarrow = count === 2 && mapWidth < measured - 8;
  const needsScroll = !centerNarrow && mapWidth > measured + 8;

  function nodeLeft(index) {
    if (count <= 1) return mapWidth / 2;
    const usable = mapWidth - sidePad * 2;
    return sidePad + (index / (count - 1)) * usable;
  }

  /** Soft up/down wave — low amplitude so it reads as a trail, not mountains. */
  function nodeTop(index) {
    const base = TOP_PAD + MAP_BAND / 2;
    return base + Math.cos(index * Math.PI) * WAVE;
  }

  function measureViewport() {
    const el = scrollRef.current;
    if (!el) return;
    setViewportW(el.clientWidth);
  }

  function drawPath() {
    const map = mapRef.current;
    const nodesRoot = nodesRef.current;
    if (!map || !nodesRoot) return;

    const gems = [...nodesRoot.querySelectorAll('.gem')];
    if (gems.length < 2) return;

    const mapRect = map.getBoundingClientRect();
    const points = gems.map((gem) => {
      const r = gem.getBoundingClientRect();
      return {
        x: r.left + r.width / 2 - mapRect.left,
        y: r.top + r.height / 2 - mapRect.top,
      };
    });

    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const midX = (prev.x + curr.x) / 2;
      const boost = (curr.y - prev.y) * 0.12;
      d += ` C ${midX} ${prev.y - boost}, ${midX} ${curr.y + boost}, ${curr.x} ${curr.y}`;
    }

    setPathD(d);
    setViewBox(`0 0 ${map.clientWidth} ${map.clientHeight}`);
  }

  useLayoutEffect(() => {
    measureViewport();
  }, [missions.length, theme.id]);

  useLayoutEffect(() => {
    drawPath();
  }, [missions, selectedId, theme.id, travel?.progress, mapWidth]);

  useEffect(() => {
    function onResize() {
      measureViewport();
      drawPath();
    }
    window.addEventListener('resize', onResize);
    const ro =
      typeof ResizeObserver !== 'undefined' && scrollRef.current
        ? new ResizeObserver(onResize)
        : null;
    if (ro && scrollRef.current) ro.observe(scrollRef.current);
    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (didScroll || !scrollRef.current || viewportW <= 0) return;
    const el = scrollRef.current;
    if (!needsScroll) {
      setDidScroll(true);
      return;
    }
    const activeIdx = Math.max(
      0,
      missions.findIndex((m) => m.status === 'active'),
    );
    requestAnimationFrame(() => {
      const x = nodeLeft(activeIdx);
      el.scrollLeft = Math.max(0, x - el.clientWidth * 0.35);
      setDidScroll(true);
    });
  }, [didScroll, missions, mapWidth, viewportW, needsScroll]);

  useEffect(() => {
    if (!travel?.active || !scrollRef.current || !needsScroll) return;
    const el = scrollRef.current;
    const fromX = nodeLeft(travel.fromIndex);
    const toX = nodeLeft(travel.toIndex);
    const x = fromX + (toX - fromX) * travel.progress;
    el.scrollTo({ left: Math.max(0, x - el.clientWidth * 0.4), behavior: 'auto' });
  }, [travel, mapWidth, count, needsScroll]);

  return (
    <main
      className={`map-scroll${centerNarrow ? ' map-scroll-center' : ''}`}
      ref={scrollRef}
    >
      <section
        className={`map map-horizontal path-${theme.pathStyle}${isInfinity ? ' map-infinity' : ''}${centerNarrow ? ' map-compact' : ''}`}
        id="learning-map"
        ref={mapRef}
        style={{ width: mapWidth, height: mapHeight, minHeight: mapHeight }}
      >
        <svg className="path-svg" viewBox={viewBox}>
          {pathD ? (
            <>
              <path className="trail trail-glow" d={pathD} />
              <path className="trail" d={pathD} />
              <path className="trail trail-flow" d={pathD} />
            </>
          ) : null}
        </svg>

        <Traveler
          pathD={pathD}
          progress={travel?.pathProgress ?? 0}
          segmentProgress={travel?.progress ?? 0}
          visible={Boolean(travel?.active)}
        />

        <div className="nodes" ref={nodesRef}>
          {missions.map((mission, index) => (
            <MissionNode
              key={mission.id}
              mission={mission}
              index={index}
              top={nodeTop(index)}
              left={nodeLeft(index)}
              selected={selectedId === mission.id}
              onSelect={onSelect}
              realmName={names?.[index] ?? `Chapter ${String(index + 1).padStart(2, '0')}`}
              conquering={conqueringId === mission.id}
              nodeImages={images}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
