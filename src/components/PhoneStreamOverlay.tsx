import React, { useEffect, useRef } from 'react';
import { X, Video, AlertTriangle } from 'lucide-react';
import type { CvFrameData } from '../scene/DigitalTwinCanvas';

interface PhoneStreamOverlayProps {
  cvFrameRef: React.MutableRefObject<CvFrameData>;
  onClose: () => void;
}

export const PhoneStreamOverlay: React.FC<PhoneStreamOverlayProps> = ({
  cvFrameRef,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let timerId = 0;
    const renderFeed = () => {
      const f = cvFrameRef.current;
      const w = canvas.width;
      const h = canvas.height;
      const horizonY = h * 0.44 - f.bikeRoll * 14;

      // Sky gradient (simulated front stereo camera exposure)
      const sky = ctx.createLinearGradient(0, 0, 0, Math.max(20, horizonY));
      sky.addColorStop(0, '#0f172a');
      sky.addColorStop(1, '#243447');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, Math.max(0, horizonY));

      // Ground asphalt gradient
      const ground = ctx.createLinearGradient(0, horizonY, 0, h);
      ground.addColorStop(0, '#1e252e');
      ground.addColorStop(1, '#10141a');
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      // Subtle roll-stabilized horizon line + steering lane projection
      ctx.save();
      ctx.translate(w / 2, horizonY);
      ctx.rotate(-f.bikeRoll * 0.8);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-w, 0);
      ctx.lineTo(w, 0);
      ctx.stroke();

      // Predicted autonomous trajectory curves
      const curve = f.bikeSteer * 95;
      ctx.strokeStyle = f.eStopActive || f.theftAlarm
        ? 'rgba(239, 68, 68, 0.65)'
        : f.avoidanceActive
          ? 'rgba(245, 158, 11, 0.7)'
          : 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2;
      for (const lane of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(lane * 52, h * 0.58);
        ctx.quadraticCurveTo(lane * 26 + curve * 0.35, h * 0.25, lane * 8 + curve * 0.6, 8);
        ctx.stroke();
      }
      ctx.restore();

      // Project detected rider & obstacles from bike-local coords into phone CV frame
      const focal = w * 0.82;
      const sorted = [...f.detections].sort((a, b) => b.dist - a.dist);
      for (const d of sorted) {
        if (d.relFwd <= 0.35) continue;
        const sx = w / 2 + (d.relRight / d.relFwd) * focal;
        const boxW = Math.max(18, Math.min(w * 0.62, (d.width / d.relFwd) * focal));
        const boxH = Math.max(22, Math.min(h * 0.78, (d.height / d.relFwd) * focal));
        const footY = horizonY + (0.95 / d.relFwd) * focal * 0.65;
        const x0 = sx - boxW / 2;
        const y0 = footY - boxH;

        const isRider = d.kind === 'rider';
        const color = isRider ? '#38bdf8' : '#f59e0b';

        // Filled translucent silhouette proxy inside CV box
        ctx.fillStyle = isRider ? 'rgba(56, 189, 248, 0.14)' : 'rgba(245, 158, 11, 0.14)';
        ctx.fillRect(x0, y0, boxW, boxH);

        // Minimal corner brackets (no cluttered full box)
        const cLen = Math.min(10, boxW * 0.28, boxH * 0.28);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        // top-left
        ctx.moveTo(x0, y0 + cLen);
        ctx.lineTo(x0, y0);
        ctx.lineTo(x0 + cLen, y0);
        // top-right
        ctx.moveTo(x0 + boxW - cLen, y0);
        ctx.lineTo(x0 + boxW, y0);
        ctx.lineTo(x0 + boxW, y0 + cLen);
        // bottom-left
        ctx.moveTo(x0, y0 + boxH - cLen);
        ctx.lineTo(x0, y0 + boxH);
        ctx.lineTo(x0 + cLen, y0 + boxH);
        // bottom-right
        ctx.moveTo(x0 + boxW - cLen, y0 + boxH);
        ctx.lineTo(x0 + boxW, y0 + boxH);
        ctx.lineTo(x0 + boxW, y0 + boxH - cLen);
        ctx.stroke();

        // Compact distance label
        ctx.font = 'bold 10px monospace';
        const text = `${isRider ? 'RIDER' : d.label} ${d.dist.toFixed(1)}m`;
        const tw = ctx.measureText(text).width + 8;
        ctx.fillStyle = 'rgba(9, 13, 18, 0.85)';
        ctx.fillRect(x0, Math.max(2, y0 - 15), tw, 14);
        ctx.fillStyle = color;
        ctx.fillText(text, x0 + 4, Math.max(12, y0 - 5));
      }

      // Subtle center reticle
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 6, horizonY);
      ctx.lineTo(w / 2 + 6, horizonY);
      ctx.moveTo(w / 2, horizonY - 6);
      ctx.lineTo(w / 2, horizonY + 6);
      ctx.stroke();

      // E-stop / alarm overlay scrim
      if (f.eStopActive || f.theftAlarm) {
        ctx.fillStyle = 'rgba(127, 29, 29, 0.42)';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fecaca';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(f.theftAlarm ? 'THEFT ALARM ACTIVE' : 'EMERGENCY STOP', w / 2, h / 2);
        ctx.textAlign = 'left';
      }

      // Top telemetry strip baked gently into camera feed
      ctx.fillStyle = 'rgba(9, 13, 18, 0.72)';
      ctx.fillRect(0, h - 22, w, 22);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px monospace';
      ctx.fillText(`ATLAS CAM · ${(f.bikeSpeed * 3.6).toFixed(1)} km/h`, 8, h - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = f.regenWatts > 5 ? '#34d399' : '#38bdf8';
      ctx.fillText(
        f.regenWatts > 5 ? `REGEN +${Math.round(f.regenWatts)}W` : `BATT ${Math.round(f.batteryPct)}%`,
        w - 8,
        h - 8
      );
      ctx.textAlign = 'left';

      timerId = window.setTimeout(renderFeed, 110);
    };

    renderFeed();
    return () => clearTimeout(timerId);
  }, [cvFrameRef]);

  const f = cvFrameRef.current;

  return (
    <aside
      aria-label="Live Phone Camera Stream"
      className="fixed top-16 left-4 z-20 w-[264px] rounded-2xl overflow-hidden border border-slate-300/60 dark:border-white/15 bg-white/95 dark:bg-[#0d131b]/95 shadow-2xl"
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-100">
          <Video className="w-3.5 h-3.5 text-sky-500" aria-hidden="true" />
          <span className="whitespace-nowrap">Phone Stream</span>
        </div>
        <div className="flex items-center gap-2">
          {f.avoidanceActive && (
            <span className="flex items-center gap-1 text-[11px] font-medium text-amber-500">
              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
              Avoid
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close phone video stream"
            className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="bg-[#0a0f15] p-1.5">
        <canvas
          ref={canvasRef}
          width={252}
          height={148}
          className="w-full h-[148px] rounded-lg block"
          aria-label="Simulated front stereo depth camera feed showing rider tracking and obstacle detection"
        />
      </div>
    </aside>
  );
};
