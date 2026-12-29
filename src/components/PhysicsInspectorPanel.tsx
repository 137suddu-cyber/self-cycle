import React from 'react';
import { X, Activity, Wind, RotateCcw, ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { ATLAS_PHYSICS, type BikeState } from '../sim/physics';

interface PhysicsInspectorPanelProps {
  bikeState: BikeState;
  obstacleCount: number;
  onPush: (torqueNs: number) => void;
  onUpright: () => void;
  onLayDown: () => void;
  onStandUp: () => void;
  onClose: () => void;
}

const TorqueBar: React.FC<{
  label: string;
  value: number;
  max: number;
  colorClass: string;
  note?: string;
}> = ({ label, value, max, colorClass, note }) => {
  const pct = Math.min(100, (Math.abs(value) / max) * 100);
  const isNeg = value < 0;
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[11px] font-mono-tabular">
        <span className="text-slate-600 dark:text-slate-400">
          {label} {note && <span className="text-[10px] opacity-70">{note}</span>}
        </span>
        <span className="text-slate-900 dark:text-slate-100 font-medium">
          {value >= 0 ? '+' : ''}
          {value.toFixed(1)} N·m
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 relative overflow-hidden">
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-400/50 dark:bg-white/25" />
        <div
          className={`absolute top-0 bottom-0 rounded-full transition-all duration-75 ${colorClass}`}
          style={{
            width: `${pct / 2}%`,
            left: isNeg ? `${50 - pct / 2}%` : '50%',
          }}
        />
      </div>
    </div>
  );
};

export const PhysicsInspectorPanel: React.FC<PhysicsInspectorPanelProps> = ({
  bikeState,
  obstacleCount,
  onPush,
  onUpright,
  onLayDown,
  onStandUp,
  onClose,
}) => {
  const p = bikeState.physics;
  const isDownOrRising = p.selfRightState !== 'active';

  return (
    <section
      role="dialog"
      aria-label="Live Rigid-Body Physics Telemetry"
      className="fixed top-16 left-4 z-30 w-[min(350px,calc(100vw-2rem))] rounded-2xl border border-slate-200 dark:border-white/12 bg-white/95 dark:bg-[#0f151e]/95 shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-sky-500" aria-hidden="true" />
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Live Physics · Old Atlas 28&quot;
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close physics inspector"
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-3.5 space-y-3.5 text-xs max-h-[70vh] overflow-y-auto vt-scroll">
        {/* Equation Header */}
        <div className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.04] font-mono-tabular text-[10px] text-slate-600 dark:text-slate-300 flex items-center justify-between">
          <span>I·φ̈ = τg + τfw + τc + τarm</span>
          <span className="text-slate-900 dark:text-white font-semibold">
            {ATLAS_PHYSICS.totalMassKg} kg · CG {ATLAS_PHYSICS.comHeightM}m
          </span>
        </div>

        {/* Roll Torque Breakdown */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 flex justify-between">
            <span>Roll Torque Balance</span>
            <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
              φ = {((bikeState.rollAngle * 180) / Math.PI).toFixed(1)}°
            </span>
          </div>
          <TorqueBar
            label="Gravity τg"
            note="(mgh·sinφ)"
            value={p.gravityTorqueNm}
            max={45}
            colorClass="bg-amber-500"
          />
          <TorqueBar
            label="Twin Bottles τfw"
            note="(−2J·α)"
            value={p.flywheelTorqueNm}
            max={10}
            colorClass="bg-sky-500"
          />
          <TorqueBar
            label="Steer Turn-in τc"
            note="(mv²h/L)"
            value={p.centrifugalTorqueNm}
            max={45}
            colorClass="bg-emerald-500"
          />
          <TorqueBar
            label="Wheel Gyro τgyro"
            value={p.gyroWheelTorqueNm}
            max={10}
            colorClass="bg-indigo-400"
          />
        </div>

        {/* Dual Counter-Rotating Flywheels */}
        <div className="pt-2.5 border-t border-slate-200 dark:border-white/10 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[11px] text-slate-900 dark:text-slate-100">
              Dual 2L Bottles (Ø104mm EN8)
            </span>
            <span className="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400">
              {p.flywheelSatPct.toFixed(0)}% max
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 font-mono-tabular text-[11px]">
            <div className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.04]">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Left Bottle</div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {p.flywheelRpmLeft >= 0 ? '+' : ''}
                {Math.round(p.flywheelRpmLeft)} RPM
              </div>
            </div>
            <div className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.04]">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Right Bottle</div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {p.flywheelRpmRight >= 0 ? '+' : ''}
                {Math.round(p.flywheelRpmRight)} RPM
              </div>
            </div>
          </div>
          <div className="flex justify-between font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400">
            <span>L = {p.flywheelMomentumNms.toFixed(2)} N·m·s</span>
            <span>{p.flywheelCurrentA.toFixed(1)} A · {p.flywheelPowerW.toFixed(0)} W</span>
          </div>
        </div>

        {/* Dedicated Steering Actuator + Hub Motor */}
        <div className="pt-2.5 border-t border-slate-200 dark:border-white/10 grid grid-cols-2 gap-2.5 font-mono-tabular text-[11px]">
          <div className="space-y-0.5">
            <div className="font-sans font-semibold text-slate-900 dark:text-slate-100">
              Steering Motor
            </div>
            <div className="text-slate-600 dark:text-slate-300">
              {p.steerActualDeg.toFixed(1)}° / {p.steerTargetDeg.toFixed(1)}°
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {p.steerTorqueNm.toFixed(1)} N·m · {p.steerRateDegS.toFixed(0)}°/s
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="font-sans font-semibold text-slate-900 dark:text-slate-100">
              Hub &amp; Self-Right Arm
            </div>
            <div className="text-slate-600 dark:text-slate-300">
              {p.hubTorqueNm.toFixed(1)} N·m · {p.busTerminalV.toFixed(1)}V
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              Arm: {p.selfRightState} ({Math.abs(p.pushArmTorqueNm).toFixed(0)} N·m)
            </div>
          </div>
        </div>

        {/* Lay Down / Stand Up Command */}
        <div className="pt-2.5 border-t border-slate-200 dark:border-white/10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onLayDown}
            disabled={p.selfRightState === 'laying' || p.selfRightState === 'lying'}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 disabled:opacity-40 dark:bg-white/[0.06] dark:hover:bg-white/12 text-slate-800 dark:text-slate-100 transition-colors"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
            Lay Down
          </button>
          <button
            type="button"
            onClick={onStandUp}
            disabled={!isDownOrRising && !p.fallen}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-white transition-colors"
          >
            <ArrowUpFromLine className="w-3.5 h-3.5" aria-hidden="true" />
            Stand Up
          </button>
        </div>

        {/* Shove Disturbance & Recovery */}
        <div className="pt-2.5 border-t border-slate-200 dark:border-white/10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPush(-1.8)}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/12 text-slate-800 dark:text-slate-100 transition-colors"
          >
            <Wind className="w-3.5 h-3.5" aria-hidden="true" />
            Shove L
          </button>
          <button
            type="button"
            onClick={() => onPush(1.8)}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/12 text-slate-800 dark:text-slate-100 transition-colors"
          >
            <Wind className="w-3.5 h-3.5" aria-hidden="true" />
            Shove R
          </button>
          <button
            type="button"
            onClick={onUpright}
            aria-label="Reset bicycle upright"
            className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
              p.fallen
                ? 'bg-red-600 text-white hover:bg-red-500'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/12 text-slate-700 dark:text-slate-200'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Upright
          </button>
        </div>

        <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
          Active grid obstacles: <strong className="text-slate-700 dark:text-slate-200">{obstacleCount}</strong>.
          Press E-Stop while leaning to see real gravity drop the bike unactuated.
        </div>
      </div>
    </section>
  );
};
