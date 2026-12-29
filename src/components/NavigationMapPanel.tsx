import React from 'react';
import {
  X,
  Lock,
  Unlock,
  Navigation,
  Trash2,
  ShieldAlert,
  LocateFixed,
  MoveRight,
} from 'lucide-react';
import { localToGps, type BikeState, type SimWorld } from '../sim/physics';

interface NavigationMapPanelProps {
  worldRef: React.MutableRefObject<SimWorld>;
  bikeState: BikeState;
  waypointCount: number;
  onAddWaypoint: (x: number, z: number) => void;
  onClearWaypoints: () => void;
  onToggleLock: () => void;
  onSimulateTamper: () => void;
  onClose: () => void;
}

const MAP_W = 420;
const MAP_H = 260;
const HALF_RANGE_X = 24; // meters shown left/right of bicycle
const HALF_RANGE_Z = 15; // meters shown up/down of bicycle

export const NavigationMapPanel: React.FC<NavigationMapPanelProps> = ({
  worldRef,
  bikeState,
  waypointCount,
  onAddWaypoint,
  onClearWaypoints,
  onToggleLock,
  onSimulateTamper,
  onClose,
}) => {
  const world = worldRef.current;

  // Dynamic bike-centered tactical radar so it works infinitely across the grid!
  const cx = bikeState.x;
  const cz = bikeState.z;

  const toSvg = (wx: number, wz: number) => ({
    sx: MAP_W / 2 + ((wx - cx) / HALF_RANGE_X) * (MAP_W / 2 - 12),
    sy: MAP_H / 2 + ((wz - cz) / HALF_RANGE_Z) * (MAP_H / 2 - 12),
  });

  const toWorld = (sx: number, sy: number) => ({
    x: cx + ((sx - MAP_W / 2) / (MAP_W / 2 - 12)) * HALF_RANGE_X,
    z: cz + ((sy - MAP_H / 2) / (MAP_H / 2 - 12)) * HALF_RANGE_Z,
  });

  const gps = localToGps(bikeState.x, bikeState.z);
  const bikePt = toSvg(bikeState.x, bikeState.z);
  const riderPt = toSvg(world.rider.x, world.rider.z);
  const geoCenter = toSvg(bikeState.geofenceCenter.x, bikeState.geofenceCenter.z);
  const geoRadiusPx = (bikeState.geofenceRadiusM / HALF_RANGE_X) * (MAP_W / 2 - 12);

  // Align grid pattern offset to world 5m lines so radar scrolls realistically!
  const pxPerMeterX = (MAP_W / 2 - 12) / HALF_RANGE_X;
  const pxPerMeterZ = (MAP_H / 2 - 12) / HALF_RANGE_Z;
  const stepX = pxPerMeterX * 5;
  const stepZ = pxPerMeterZ * 5;
  const offX = ((-cx % 5) + 5) % 5;
  const offZ = ((-cz % 5) + 5) % 5;

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (bikeState.locked || bikeState.eStopActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * MAP_W;
    const sy = ((e.clientY - rect.top) / rect.height) * MAP_H;
    const w = toWorld(sx, sy);
    onAddWaypoint(w.x, w.z);
  };

  const activeWaypoints = world.waypoints.slice(world.activeWaypointIdx);
  const routePolyline = [
    `${bikePt.sx.toFixed(1)},${bikePt.sy.toFixed(1)}`,
    ...activeWaypoints.map((wp) => {
      const pt = toSvg(wp.x, wp.z);
      return `${pt.sx.toFixed(1)},${pt.sy.toFixed(1)}`;
    }),
  ].join(' ');

  return (
    <section
      role="dialog"
      aria-label="Infinite Grid Radar, Route Planner, and Theft Lock"
      className="fixed top-16 right-4 z-30 w-[min(450px,calc(100vw-2rem))] rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0f151e] shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-2">
          <Navigation className="w-4 h-4 text-sky-500" aria-hidden="true" />
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Grid Radar &amp; Theft Guard
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close radar and security panel"
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-4 space-y-4">
        <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#e8eff6] dark:bg-[#0a1017]">
          <svg
            viewBox={`0 0 ${MAP_W} ${MAP_H}`}
            className={`w-full h-auto block ${
              bikeState.locked || bikeState.eStopActive ? 'cursor-not-allowed' : 'cursor-crosshair'
            }`}
            onClick={handleSvgClick}
            role="img"
            aria-label="Bike-centered infinite grid radar. Click to place navigation waypoints."
          >
            <defs>
              <pattern
                id="vt-radar-grid"
                x={offX * pxPerMeterX}
                y={offZ * pxPerMeterZ}
                width={stepX}
                height={stepZ}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${stepX} 0 L 0 0 0 ${stepZ}`}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.14"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width={MAP_W} height={MAP_H} fill="url(#vt-radar-grid)" className="text-slate-500" />

            {/* Subtle range rings */}
            <circle cx={MAP_W / 2} cy={MAP_H / 2} r={pxPerMeterX * 10} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeDasharray="4 4" className="text-sky-500" />

            {/* Geofence circle when locked */}
            {bikeState.locked && (
              <circle
                cx={geoCenter.sx}
                cy={geoCenter.sy}
                r={geoRadiusPx}
                fill={bikeState.theftAlarm ? 'rgba(239,68,68,0.14)' : 'rgba(245,158,11,0.10)'}
                stroke={bikeState.theftAlarm ? '#ef4444' : '#f59e0b'}
                strokeWidth="1.6"
                strokeDasharray="6 4"
              />
            )}

            {/* Active waypoint route */}
            {activeWaypoints.length > 0 && (
              <polyline
                points={routePolyline}
                fill="none"
                stroke="#0ea5e9"
                strokeWidth="2.2"
                strokeDasharray="5 4"
              />
            )}

            {/* Live dynamic obstacles */}
            {world.obstacles.map((obs) => {
              const p = toSvg(obs.x, obs.z);
              return (
                <circle
                  key={obs.id}
                  cx={p.sx}
                  cy={p.sy}
                  r={obs.kind === 'barrier' ? 5.5 : 3.8}
                  fill="#f59e0b"
                  fillOpacity={0.3 + obs.fade * 0.65}
                />
              );
            })}

            {/* Waypoints */}
            {activeWaypoints.map((wp, idx) => {
              const p = toSvg(wp.x, wp.z);
              return (
                <g key={wp.id}>
                  <circle cx={p.sx} cy={p.sy} r="8" fill="#0ea5e9" />
                  <text
                    x={p.sx}
                    y={p.sy + 3.5}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="9"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {idx + 1}
                  </text>
                </g>
              );
            })}

            {/* Walking Rider Pin */}
            <circle cx={riderPt.sx} cy={riderPt.sy} r="6.5" fill="none" stroke="#38bdf8" strokeWidth="1.6" />
            <circle cx={riderPt.sx} cy={riderPt.sy} r="3" fill="#38bdf8" />

            {/* Old Atlas Bike Marker (centered) */}
            <g transform={`translate(${bikePt.sx}, ${bikePt.sy}) rotate(${(bikeState.heading * 180) / Math.PI})`}>
              <polygon
                points="10,0 -7,-6 -4,0 -7,6"
                fill={
                  bikeState.eStopActive || bikeState.theftAlarm || bikeState.physics.fallen
                    ? '#ef4444'
                    : bikeState.locked
                      ? '#f59e0b'
                      : '#10b981'
                }
                stroke="#0f172a"
                strokeWidth="1.2"
              />
            </g>
          </svg>

          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300 pointer-events-none">
            <span className="flex items-center gap-1 bg-white/85 dark:bg-[#090d12]/85 px-2 py-0.5 rounded">
              <LocateFixed className="w-3 h-3 text-sky-500" aria-hidden="true" />
              {gps.lat.toFixed(5)}, {gps.lng.toFixed(5)}
            </span>
            <span className="bg-white/85 dark:bg-[#090d12]/85 px-2 py-0.5 rounded">
              {bikeState.locked ? 'Geofence 14m' : 'Click grid to route'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
            <MoveRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {waypointCount > 0
                ? `${waypointCount} active waypoint${waypointCount === 1 ? '' : 's'}`
                : `Grid pos (${cx.toFixed(0)}m, ${cz.toFixed(0)}m)`}
            </span>
          </div>
          <button
            type="button"
            onClick={onClearWaypoints}
            disabled={waypointCount === 0}
            aria-label="Clear planned waypoints"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/8 dark:hover:bg-white/14 text-slate-600 dark:text-slate-300 disabled:opacity-40 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear
          </button>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Remote Hub Lock &amp; Geofence
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {bikeState.theftAlarm
                  ? 'Alarm triggered: bike moved outside geofence'
                  : bikeState.locked
                    ? 'Motor shorted to hold · GNSS tracking active'
                    : 'Unlocked for autonomous following or routing'}
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleLock}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                bikeState.locked
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200'
              }`}
            >
              {bikeState.locked ? (
                <>
                  <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                  Unlock
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Remote Lock
                </>
              )}
            </button>
          </div>

          {bikeState.locked && (
            <button
              type="button"
              onClick={onSimulateTamper}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors"
            >
              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
              Test Theft Tamper Alert
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
