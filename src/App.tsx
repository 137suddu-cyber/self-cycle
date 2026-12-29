import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpFromLine,
  BatteryCharging,
  BatteryFull,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  MapPin,
  Moon,
  OctagonX,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Unlock,
  Video,
  Wind,
} from 'lucide-react';
import {
  createDefaultAlerts,
  createInitialWorld,
  createObstacleAhead,
  layDownBike,
  standUpBike,
  uprightBike,
  type BikeState,
  type MaintenanceAlert,
  type RiderInput,
  type SimWorld,
} from './sim/physics';
import {
  DigitalTwinCanvas,
  type CameraPreset,
  type CvFrameData,
  type PendingImpulse,
} from './scene/DigitalTwinCanvas';
import { PhoneStreamOverlay } from './components/PhoneStreamOverlay';
import { NavigationMapPanel } from './components/NavigationMapPanel';
import { HardwareBomDrawer } from './components/HardwareBomDrawer';
import { MaintenanceAlertsPanel } from './components/MaintenanceAlertsPanel';
import { PhysicsInspectorPanel } from './components/PhysicsInspectorPanel';

const CAMERA_LABELS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'chase', label: 'Chase' },
  { id: 'bottles', label: 'Bottles' },
  { id: 'handlebar', label: 'OLED' },
  { id: 'profile', label: 'Side' },
  { id: 'overhead', label: 'Top' },
];

export default function App() {
  const worldRef = useRef<SimWorld>(createInitialWorld());
  const pendingImpulseRef = useRef<PendingImpulse>({});
  const riderInputRef = useRef<RiderInput>({ forward: 0, turn: 0, jog: false });
  const keysPressedRef = useRef<Set<string>>(new Set());
  const padInputRef = useRef<{ forward: number; turn: number }>({ forward: 0, turn: 0 });

  const cvFrameRef = useRef<CvFrameData>({
    bikeHeading: 0,
    bikeSpeed: 0,
    bikeRoll: 0,
    bikeSteer: 0,
    batteryPct: 86.4,
    regenWatts: 0,
    avoidanceActive: false,
    eStopActive: false,
    locked: false,
    theftAlarm: false,
    mode: 'follow',
    targetDistanceM: 3.5,
    detections: [],
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('vt-theme');
      if (saved === 'light') return false;
      return true;
    } catch {
      return true;
    }
  });

  const [bikeState, setBikeState] = useState<BikeState>(() => ({
    ...worldRef.current.bike,
    physics: { ...worldRef.current.bike.physics },
  }));
  const [bottleReveal, setBottleReveal] = useState<boolean>(false);
  const [waypointCount, setWaypointCount] = useState(0);
  const [obstacleCount, setObstacleCount] = useState(worldRef.current.obstacles.length);
  const [riderAuto, setRiderAuto] = useState<boolean>(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('chase');
  const [dockOpen, setDockOpen] = useState(true);
  const [showPhoneFeed, setShowPhoneFeed] = useState(false);
  const [showPhysics, setShowPhysics] = useState(false);
  const [activePanel, setActivePanel] = useState<'none' | 'map' | 'alerts' | 'bom'>('none');
  const [riderPaused, setRiderPaused] = useState(false);
  const [targetDist, setTargetDist] = useState<number>(worldRef.current.bike.targetDistanceM);
  const [alerts, setAlerts] = useState<MaintenanceAlert[]>(createDefaultAlerts);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'warning' | 'critical' } | null>(null);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('vt-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  const syncRiderInput = useCallback(() => {
    const keys = keysPressedRef.current;
    let fwd = padInputRef.current.forward;
    let turn = padInputRef.current.turn;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) turn -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) turn += 1;
    riderInputRef.current = {
      forward: Math.max(-1, Math.min(1, fwd)),
      turn: Math.max(-1, Math.min(1, turn)),
      jog: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    };
  }, []);

  const handleSpawnObstacle = useCallback(() => {
    const obs = createObstacleAhead(worldRef.current, { dist: 7.5, lateralOffset: (Math.random() - 0.5) * 1.4 });
    worldRef.current.obstacles.push(obs);
    setObstacleCount(worldRef.current.obstacles.length);
    setToast({ text: `Spawned ${obs.kind} ahead on grid`, tone: 'info' });
  }, []);

  // Keyboard shortcuts + WASD / Arrows manual rider walking controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight'
      ) {
        if (e.code.startsWith('Arrow')) e.preventDefault();
        keysPressedRef.current.add(e.code);
        syncRiderInput();
        return;
      }

      if (e.key === 'h' || e.key === 'H') setDockOpen((v) => !v);
      else if (e.key === 'r' || e.key === 'R') setBottleReveal((v) => !v);
      else if (e.key === 'o' || e.key === 'O') handleSpawnObstacle();
      else if (e.key === 'p' || e.key === 'P') setShowPhysics((v) => !v);
      else if (e.key === 'l' || e.key === 'L') {
        const sr = worldRef.current.bike.physics.selfRightState;
        if (sr === 'active' && !worldRef.current.bike.physics.fallen) {
          layDownBike(worldRef.current);
        } else {
          standUpBike(worldRef.current);
        }
      } else if (e.key === ' ') {
        e.preventDefault();
        const next = !worldRef.current.rider.paused;
        worldRef.current.rider.paused = next;
        setRiderPaused(next);
      } else if (e.key === '1') setCameraPreset('chase');
      else if (e.key === '2') setCameraPreset('bottles');
      else if (e.key === '3') setCameraPreset('handlebar');
      else if (e.key === '4') setCameraPreset('profile');
      else if (e.key === '5') setCameraPreset('overhead');
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
      syncRiderInput();
    };

    const onBlur = () => {
      keysPressedRef.current.clear();
      padInputRef.current = { forward: 0, turn: 0 };
      syncRiderInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [syncRiderInput, handleSpawnObstacle]);

  const setPadDir = (forward: number, turn: number) => {
    padInputRef.current = { forward, turn };
    syncRiderInput();
  };

  const pushAlert = useCallback(
    (title: string, detail: string, severity: MaintenanceAlert['severity']) => {
      setAlerts((prev) => [
        {
          id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          detail,
          severity,
          timestamp: Date.now(),
          read: false,
        },
        ...prev,
      ]);
      setToast({ text: title, tone: severity });
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`VeloTwin: ${title}`, { body: detail });
        } catch {
          // ignore
        }
      }
    },
    []
  );

  const handleTelemetry = useCallback(
    (snapshot: BikeState, wpCount: number, isAuto: boolean, obsCount: number) => {
      setBikeState(snapshot);
      setWaypointCount(wpCount);
      setRiderAuto(isAuto);
      setObstacleCount(obsCount);
    },
    []
  );

  const handleAutoAlarm = useCallback(() => {
    pushAlert(
      'Theft alarm triggered',
      'Old Atlas bicycle moved outside armed 14m geofence while hub motor locked.',
      'critical'
    );
  }, [pushAlert]);

  const handleToggleReveal = () => {
    setBottleReveal((prev) => {
      const next = !prev;
      setToast({
        text: next
          ? 'Revealing hidden dual flywheels & steering actuator'
          : 'Stealth mode: disguised as steel water bottles',
        tone: 'info',
      });
      return next;
    });
  };

  const handleUpright = () => {
    uprightBike(worldRef.current);
    worldRef.current.bike.eStopActive = false;
    setBikeState({
      ...worldRef.current.bike,
      physics: { ...worldRef.current.bike.physics },
    });
    setToast({ text: 'Bicycle reset upright — 3-state LQR active (zero wobble)', tone: 'info' });
  };

  const handleLayDown = () => {
    layDownBike(worldRef.current);
    setBikeState({ ...worldRef.current.bike, physics: { ...worldRef.current.bike.physics } });
    setToast({ text: 'Laying down smoothly onto 68° bar-end rest pad…', tone: 'info' });
  };

  const handleStandUp = () => {
    standUpBike(worldRef.current);
    setBikeState({ ...worldRef.current.bike, physics: { ...worldRef.current.bike.physics } });
    setToast({ text: 'Self-righting: motorized push-arm lifting → 2L flywheel catch!', tone: 'info' });
  };

  const handleToggleEStop = () => {
    const b = worldRef.current.bike;
    b.eStopActive = !b.eStopActive;
    if (!b.eStopActive && b.physics.fallen) {
      uprightBike(worldRef.current);
    }
    setBikeState({ ...b, physics: { ...b.physics } });
    if (b.eStopActive) {
      pushAlert(
        'Emergency stop engaged',
        'Balance motors disabled & E-ABS regen braking active. Real gravity will tip if leaning.',
        'critical'
      );
    } else {
      setToast({ text: 'Emergency stop cleared — autonomous mode ready', tone: 'info' });
    }
  };

  const handleToggleLock = () => {
    const b = worldRef.current.bike;
    b.locked = !b.locked;
    if (b.locked) {
      b.geofenceCenter = { x: b.x, z: b.z };
      b.theftAlarm = false;
      worldRef.current.waypoints = [];
      worldRef.current.activeWaypointIdx = 0;
      setWaypointCount(0);
      setToast({ text: 'Remote lock armed · 14m geofence active', tone: 'warning' });
    } else {
      b.theftAlarm = false;
      uprightBike(worldRef.current);
      setToast({ text: 'Bicycle unlocked — resuming tracking', tone: 'info' });
    }
    setBikeState({ ...b, physics: { ...b.physics } });
  };

  const handleSimulateTamper = () => {
    pendingImpulseRef.current.tamper = { dx: 15.2, dz: 1.5 };
  };

  const handlePush = (torqueNs: number) => {
    pendingImpulseRef.current.rollTorqueNs = torqueNs;
    setToast({
      text: `${torqueNs > 0 ? 'Right' : 'Left'} shove (${Math.abs(torqueNs)} N·m·s) applied`,
      tone: 'info',
    });
  };

  const handleDistanceChange = (value: number) => {
    setTargetDist(value);
    worldRef.current.bike.targetDistanceM = value;
  };

  const handleToggleRiderWalk = () => {
    const next = !worldRef.current.rider.paused;
    worldRef.current.rider.paused = next;
    setRiderPaused(next);
  };

  const handleToggleRiderAuto = () => {
    const next = !worldRef.current.rider.autoMode;
    worldRef.current.rider.autoMode = next;
    worldRef.current.rider.paused = false;
    setRiderPaused(false);
    setRiderAuto(next);
    setToast({
      text: next ? 'Rider auto-walk enabled' : 'Manual mode: use WASD / Arrows or pad',
      tone: 'info',
    });
  };

  const handleAddWaypoint = (x: number, z: number) => {
    const w = worldRef.current;
    if (w.waypoints.length >= 8) return;
    w.waypoints.push({
      id: `wp-${Date.now()}`,
      x,
      z,
      label: `Stop ${w.waypoints.length + 1}`,
    });
    setWaypointCount(w.waypoints.length - w.activeWaypointIdx);
    setToast({ text: 'Route waypoint placed on grid', tone: 'info' });
  };

  const handleClearWaypoints = () => {
    worldRef.current.waypoints = [];
    worldRef.current.activeWaypointIdx = 0;
    setWaypointCount(0);
    setToast({ text: 'Route cleared — returning to rider follow', tone: 'info' });
  };

  const handleEnablePush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPushPermission(result);
    } catch {
      setPushPermission('denied');
    }
  };

  const handleMarkAllRead = () => {
    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
  };

  const unreadCount = alerts.filter((a) => !a.read).length;
  const srState = bikeState.physics.selfRightState;
  const modeText =
    srState === 'laying'
      ? 'Laying'
      : srState === 'lying'
        ? 'Resting 68°'
        : srState === 'deploying'
          ? 'Arm Out'
          : srState === 'lifting'
            ? 'Lifting'
            : srState === 'catching'
              ? 'Catching'
              : bikeState.physics.fallen
                ? 'Tipped'
                : bikeState.eStopActive
                  ? 'E-Stop'
                  : bikeState.theftAlarm
                    ? 'Alarm'
                    : bikeState.locked
                      ? 'Locked'
                      : bikeState.mode === 'route'
                        ? 'Routing'
                        : 'Following';

  return (
    <div
      className="relative w-full h-screen overflow-hidden bg-[#e2e7ee] dark:bg-[#0d1218] text-slate-900 dark:text-slate-100 select-none"
      data-mode={bikeState.mode}
      data-reveal={bottleReveal ? 'true' : 'false'}
      data-rider-auto={riderAuto ? 'true' : 'false'}
      data-fallen={bikeState.physics.fallen ? 'true' : 'false'}
    >
      {/* Full-Viewport Infinite-Grid 3D Scene */}
      <div className="absolute inset-0">
        <DigitalTwinCanvas
          worldRef={worldRef}
          riderInputRef={riderInputRef}
          cvFrameRef={cvFrameRef}
          pendingImpulseRef={pendingImpulseRef}
          cameraPreset={cameraPreset}
          bottleReveal={bottleReveal}
          isDark={isDark}
          onTelemetry={handleTelemetry}
          onAutoAlarm={handleAutoAlarm}
        />
      </div>

      {/* Minimal Top Bar */}
      <header className="fixed top-4 left-4 right-4 z-20 flex items-center justify-between gap-4 pointer-events-none">
        <div className="flex items-baseline gap-3 px-3.5 py-2 rounded-xl bg-white/90 dark:bg-[#0d131b]/90 border border-slate-200/80 dark:border-white/10 pointer-events-auto shadow-sm">
          <h1 className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            VeloTwin · Atlas
          </h1>
          <span
            className="hidden sm:inline font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap"
            aria-label={`Status ${modeText}, Speed ${(bikeState.speed * 3.6).toFixed(1)} km/h, Roll ${((bikeState.rollAngle * 180) / Math.PI).toFixed(1)} deg`}
          >
            <span
              className={
                bikeState.eStopActive || bikeState.theftAlarm || bikeState.physics.fallen
                  ? 'text-red-500 font-semibold'
                  : bikeState.locked
                    ? 'text-amber-500 font-semibold'
                    : bikeState.regenWatts > 5
                      ? 'text-emerald-500 font-semibold'
                      : 'text-sky-600 dark:text-sky-400 font-medium'
              }
            >
              {modeText}
            </span>
            <span aria-hidden="true"> · </span>
            <span>{(bikeState.speed * 3.6).toFixed(1)} km/h</span>
            <span aria-hidden="true"> · </span>
            <span>{((bikeState.rollAngle * 180) / Math.PI).toFixed(1)}°</span>
            <span aria-hidden="true"> · </span>
            <span>{Math.round(Math.abs(bikeState.physics.flywheelRpmLeft))} rpm</span>
          </span>
        </div>

        <nav
          aria-label="Primary workspace controls"
          className="flex items-center gap-1 p-1 rounded-xl bg-white/90 dark:bg-[#0d131b]/90 border border-slate-200/80 dark:border-white/10 pointer-events-auto shadow-sm"
        >
          <button
            type="button"
            onClick={() => {
              setShowPhysics((v) => !v);
              setShowPhoneFeed(false);
            }}
            aria-label="Toggle live rigid-body physics inspector"
            aria-pressed={showPhysics}
            title="Live Physics Inspector (P)"
            className={`p-2 rounded-lg transition-colors ${
              showPhysics
                ? 'bg-sky-500 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <Activity className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowPhoneFeed((v) => !v);
              setShowPhysics(false);
            }}
            aria-label="Toggle live phone camera feed"
            aria-pressed={showPhoneFeed}
            title="Live phone camera stream"
            className={`p-2 rounded-lg transition-colors ${
              showPhoneFeed
                ? 'bg-sky-500 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <Video className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setActivePanel((p) => (p === 'map' ? 'none' : 'map'))}
            aria-label="Open infinite grid radar and theft lock"
            aria-pressed={activePanel === 'map'}
            title="Grid Radar & Theft Guard"
            className={`p-2 rounded-lg transition-colors ${
              activePanel === 'map'
                ? 'bg-sky-500 text-white'
                : bikeState.theftAlarm
                  ? 'text-red-500 hover:bg-red-500/10'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <MapPin className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setActivePanel((p) => (p === 'alerts' ? 'none' : 'alerts'))}
            aria-label={`Maintenance alerts (${unreadCount} unread)`}
            aria-pressed={activePanel === 'alerts'}
            title="Maintenance alerts"
            className={`relative p-2 rounded-lg transition-colors ${
              activePanel === 'alerts'
                ? 'bg-sky-500 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <Bell className="w-4 h-4" aria-hidden="true" />
            {unreadCount > 0 && activePanel !== 'alerts' && (
              <span className="absolute top-1 right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-amber-500 text-[9px] font-bold text-slate-950 flex items-center justify-center leading-none">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActivePanel((p) => (p === 'bom' ? 'none' : 'bom'))}
            aria-label="Open Old Atlas retrofit BOM and steering motor analysis"
            aria-pressed={activePanel === 'bom'}
            title="Hyderabad BOM (₹) & Steering Motor Q&A"
            className={`p-2 rounded-lg transition-colors ${
              activePanel === 'bom'
                ? 'bg-sky-500 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="w-px h-5 bg-slate-200 dark:bg-white/12 mx-0.5" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
          </button>
        </nav>
      </header>

      {/* Left Floating Panels (Mutually Exclusive so center stays clear) */}
      {showPhysics && (
        <PhysicsInspectorPanel
          bikeState={bikeState}
          obstacleCount={obstacleCount}
          onPush={handlePush}
          onUpright={handleUpright}
          onLayDown={handleLayDown}
          onStandUp={handleStandUp}
          onClose={() => setShowPhysics(false)}
        />
      )}

      {showPhoneFeed && (
        <PhoneStreamOverlay cvFrameRef={cvFrameRef} onClose={() => setShowPhoneFeed(false)} />
      )}

      {activePanel === 'map' && (
        <NavigationMapPanel
          worldRef={worldRef}
          bikeState={bikeState}
          waypointCount={waypointCount}
          onAddWaypoint={handleAddWaypoint}
          onClearWaypoints={handleClearWaypoints}
          onToggleLock={handleToggleLock}
          onSimulateTamper={handleSimulateTamper}
          onClose={() => setActivePanel('none')}
        />
      )}

      {activePanel === 'alerts' && (
        <MaintenanceAlertsPanel
          alerts={alerts}
          bikeState={bikeState}
          onMarkAllRead={handleMarkAllRead}
          onEnablePush={handleEnablePush}
          pushPermission={pushPermission}
          onClose={() => setActivePanel('none')}
        />
      )}

      {activePanel === 'bom' && (
        <HardwareBomDrawer onClose={() => setActivePanel('none')} />
      )}

      {/* Compact Manual Rider Walk Pad (Bottom-Left) */}
      <div
        className="hidden sm:flex fixed bottom-24 left-4 z-20 flex-col items-center gap-1.5 p-2 rounded-2xl bg-white/88 dark:bg-[#0d131b]/88 border border-slate-200/80 dark:border-white/10 shadow-md"
        aria-label="Manual walking rider controls"
      >
        <button
          type="button"
          onClick={handleToggleRiderAuto}
          aria-pressed={!riderAuto}
          className={`w-full px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors ${
            riderAuto
              ? 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
              : 'bg-sky-500 text-white'
          }`}
        >
          {riderAuto ? 'Auto Walk' : 'Manual'}
        </button>
        <div className="grid grid-cols-3 gap-0.5">
          <div />
          <button
            type="button"
            aria-label="Walk forward (W)"
            onPointerDown={() => setPadDir(1, 0)}
            onPointerUp={() => setPadDir(0, 0)}
            onPointerLeave={() => setPadDir(0, 0)}
            className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 active:bg-sky-500 active:text-white dark:bg-white/[0.07] dark:hover:bg-white/15 text-slate-700 dark:text-slate-200"
          >
            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Turn left (A)"
            onPointerDown={() => setPadDir(0.5, -1)}
            onPointerUp={() => setPadDir(0, 0)}
            onPointerLeave={() => setPadDir(0, 0)}
            className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 active:bg-sky-500 active:text-white dark:bg-white/[0.07] dark:hover:bg-white/15 text-slate-700 dark:text-slate-200"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Walk backward (S)"
            onPointerDown={() => setPadDir(-0.8, 0)}
            onPointerUp={() => setPadDir(0, 0)}
            onPointerLeave={() => setPadDir(0, 0)}
            className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 active:bg-sky-500 active:text-white dark:bg-white/[0.07] dark:hover:bg-white/15 text-slate-700 dark:text-slate-200"
          >
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Turn right (D)"
            onPointerDown={() => setPadDir(0.5, 1)}
            onPointerUp={() => setPadDir(0, 0)}
            onPointerLeave={() => setPadDir(0, 0)}
            className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 active:bg-sky-500 active:text-white dark:bg-white/[0.07] dark:hover:bg-white/15 text-slate-700 dark:text-slate-200"
          >
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        <span className="text-[9px] font-mono-tabular text-slate-500 dark:text-slate-400">
          WASD · Shift jog
        </span>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-24 right-4 z-30 max-w-xs px-3.5 py-2.5 rounded-xl text-xs font-medium shadow-lg border ${
            toast.tone === 'critical'
              ? 'bg-red-600 text-white border-red-500'
              : toast.tone === 'warning'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 border-slate-200 dark:border-white/12'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[97vw]">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          aria-label={dockOpen ? 'Hide control dock' : 'Show control dock'}
          aria-expanded={dockOpen}
          className="inline-flex items-center gap-1 px-3 py-1 mb-1.5 rounded-full text-[11px] font-medium bg-white/90 dark:bg-[#0d131b]/90 border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shadow-sm"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              Hide
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              Controls
            </>
          )}
        </button>

        {dockOpen && (
          <div className="flex flex-wrap lg:flex-nowrap items-center justify-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-white/94 dark:bg-[#0d131b]/94 border border-slate-200/80 dark:border-white/12 shadow-xl">
            {/* Stealth Water-Bottle & Steering Actuator Reveal Toggle */}
            <button
              type="button"
              onClick={handleToggleReveal}
              aria-pressed={bottleReveal}
              aria-label={bottleReveal ? 'Hide balancing mechanism inside water bottles' : 'Reveal hidden reaction wheels and steering actuator'}
              title="Toggle Stealth Water Bottles / Reveal Flywheels & Steering Motor (R)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                bottleReveal
                  ? 'bg-sky-500 text-white hover:bg-sky-400'
                  : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/12'
              }`}
            >
              {bottleReveal ? (
                <>
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  Reveal
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  Stealth
                </>
              )}
            </button>

            <div className="hidden lg:block w-px h-6 bg-slate-200 dark:bg-white/10" aria-hidden="true" />

            {/* Battery & Regen Metric */}
            <div className="flex items-center gap-1.5 shrink-0">
              {bikeState.regenWatts > 5 ? (
                <BatteryCharging className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
              ) : (
                <BatteryFull
                  className={`w-4 h-4 shrink-0 ${
                    bikeState.batteryPct < 20 ? 'text-red-500' : 'text-sky-500'
                  }`}
                  aria-hidden="true"
                />
              )}
              <div className="font-mono-tabular leading-tight">
                <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {bikeState.batteryPct.toFixed(1)}%
                </div>
                <div
                  className={`text-[10px] whitespace-nowrap ${
                    bikeState.regenWatts > 5
                      ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {bikeState.regenWatts > 5
                    ? `+${Math.round(bikeState.regenWatts)}W`
                    : `${Math.round(bikeState.motorWatts)}W`}
                </div>
              </div>
            </div>

            {/* Tracking Distance Slider */}
            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="follow-distance-slider"
                className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
              >
                Gap
              </label>
              <input
                id="follow-distance-slider"
                type="range"
                min={1.5}
                max={8.0}
                step={0.5}
                value={targetDist}
                onChange={(e) => handleDistanceChange(parseFloat(e.target.value))}
                className="vt-slider w-16 sm:w-20"
              />
              <span className="font-mono-tabular text-[11px] font-semibold text-slate-900 dark:text-slate-100 w-8 text-right">
                {targetDist.toFixed(1)}m
              </span>
            </div>

            {/* Camera Views */}
            <div
              className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] shrink-0"
              role="group"
              aria-label="Camera views"
            >
              {CAMERA_LABELS.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => setCameraPreset(cam.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    cameraPreset === cam.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleSpawnObstacle}
                aria-label="Spawn obstacle ahead"
                title="Drop obstacle ahead (O)"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/12 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Cone
              </button>

              <button
                type="button"
                onClick={handleToggleRiderWalk}
                aria-label={riderPaused ? 'Resume rider walking' : 'Pause rider walking'}
                title={riderPaused ? 'Resume rider (Space)' : 'Pause rider (Space)'}
                className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/12 text-slate-700 dark:text-slate-200 transition-colors"
              >
                {riderPaused ? (
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={srState === 'active' && !bikeState.physics.fallen ? handleLayDown : handleStandUp}
                aria-label={srState === 'active' && !bikeState.physics.fallen ? 'Command bicycle to lay down on side' : 'Command bicycle to stand up straight'}
                title={srState === 'active' && !bikeState.physics.fallen ? 'Lay Down 68° (L)' : 'Stand Up via push-arm + 2L catch (L)'}
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  srState !== 'active' || bikeState.physics.fallen
                    ? 'bg-sky-500 text-white hover:bg-sky-400'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/12 text-slate-700 dark:text-slate-200'
                }`}
              >
                {srState === 'active' && !bikeState.physics.fallen ? (
                  <>
                    <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
                    Lay
                  </>
                ) : (
                  <>
                    <ArrowUpFromLine className="w-3.5 h-3.5" aria-hidden="true" />
                    Rise
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handlePush((Math.random() > 0.5 ? 1 : -1) * 1.8)}
                aria-label="Apply lateral shove impulse to test physics balance"
                title="Test self-balance nudge (1.8 N·m·s)"
                className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/12 text-slate-700 dark:text-slate-200 transition-colors"
              >
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handleToggleLock}
                aria-label={bikeState.locked ? 'Unlock bicycle' : 'Lock bicycle'}
                title={bikeState.locked ? 'Unlock' : 'Remote Lock'}
                className={`p-2 rounded-lg transition-colors ${
                  bikeState.locked
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/12 text-slate-700 dark:text-slate-200'
                }`}
              >
                {bikeState.locked ? (
                  <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleEStop}
                aria-label={bikeState.eStopActive || bikeState.physics.fallen ? 'Reset upright and clear stop' : 'Trigger emergency stop'}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  bikeState.eStopActive || bikeState.physics.fallen
                    ? 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200'
                    : 'bg-red-600 text-white hover:bg-red-500'
                }`}
              >
                {bikeState.eStopActive || bikeState.physics.fallen ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset
                  </>
                ) : (
                  <>
                    <OctagonX className="w-3.5 h-3.5" aria-hidden="true" />
                    E-Stop
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
