import * as THREE from 'three';
import type { BikeState } from '../sim/physics';

export interface ProceduralTextures {
  tireBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  atlasChaincaseMap: THREE.CanvasTexture;
  atlasHeadBadgeMap: THREE.CanvasTexture;
  atlasGoldDecalMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Tire tread bump map (28" roadster diamond/channel tread)
  const tireCanvas = document.createElement('canvas');
  tireCanvas.width = 128;
  tireCanvas.height = 64;
  const tctx = tireCanvas.getContext('2d')!;
  tctx.fillStyle = '#606060';
  tctx.fillRect(0, 0, 128, 64);
  tctx.strokeStyle = '#d4d4d4';
  tctx.lineWidth = 3;
  for (let x = 0; x < 128; x += 12) {
    tctx.beginPath();
    tctx.moveTo(x, 0);
    tctx.lineTo(x + 6, 32);
    tctx.lineTo(x, 64);
    tctx.stroke();
  }
  const tireBump = new THREE.CanvasTexture(tireCanvas);
  tireBump.wrapS = THREE.RepeatWrapping;
  tireBump.wrapT = THREE.RepeatWrapping;
  tireBump.repeat.set(22, 1);

  // 2. Soft radial contact shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  // 3. Classic Old Atlas Goldline full chaincase livery (gloss black + gold pinstripe + "ATLAS" script!)
  const ccCanvas = document.createElement('canvas');
  ccCanvas.width = 512;
  ccCanvas.height = 192;
  const cctx = ccCanvas.getContext('2d')!;
  cctx.fillStyle = '#0e1115';
  cctx.fillRect(0, 0, 512, 192);
  // Subtle enamel sheen gradient
  const sheen = cctx.createLinearGradient(0, 0, 0, 192);
  sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.35)');
  cctx.fillStyle = sheen;
  cctx.fillRect(0, 0, 512, 192);
  // Double gold pinstripe border along chaincase contour
  cctx.strokeStyle = '#d4a442';
  cctx.lineWidth = 4;
  cctx.strokeRect(18, 22, 476, 148);
  cctx.strokeStyle = '#b45309';
  cctx.lineWidth = 2;
  cctx.strokeRect(26, 30, 460, 132);
  // Classic crest typography
  cctx.fillStyle = '#e5be62';
  cctx.font = 'bold 50px Georgia, serif';
  cctx.textAlign = 'center';
  cctx.textBaseline = 'middle';
  cctx.fillText('ATLAS', 295, 86);
  cctx.fillStyle = '#cf9e3d';
  cctx.font = 'bold 16px sans-serif';
  cctx.fillText('GOLDLINE SUPER', 295, 130);
  // Subtle oil-bath inspection ring near rear
  cctx.strokeStyle = '#64748b';
  cctx.lineWidth = 3;
  cctx.beginPath();
  cctx.arc(82, 96, 18, 0, Math.PI * 2);
  cctx.stroke();
  const atlasChaincaseMap = new THREE.CanvasTexture(ccCanvas);
  atlasChaincaseMap.colorSpace = THREE.SRGBColorSpace;
  atlasChaincaseMap.anisotropy = maxAnisotropy;

  // 4. Brass head-tube crest badge ("ATLAS INDIA")
  const badgeCanvas = document.createElement('canvas');
  badgeCanvas.width = 128;
  badgeCanvas.height = 192;
  const bctx = badgeCanvas.getContext('2d')!;
  bctx.fillStyle = '#b98b2e';
  bctx.fillRect(0, 0, 128, 192);
  // Shield border
  bctx.fillStyle = '#7f1d1d';
  bctx.beginPath();
  bctx.roundRect(10, 12, 108, 168, 28);
  bctx.fill();
  bctx.strokeStyle = '#f5d27a';
  bctx.lineWidth = 6;
  bctx.stroke();
  // Globe silhouette
  bctx.strokeStyle = '#f5d27a';
  bctx.lineWidth = 3;
  bctx.beginPath();
  bctx.arc(64, 74, 28, 0, Math.PI * 2);
  bctx.stroke();
  bctx.beginPath();
  bctx.ellipse(64, 74, 13, 28, 0, 0, Math.PI * 2);
  bctx.stroke();
  bctx.beginPath();
  bctx.moveTo(36, 74);
  bctx.lineTo(92, 74);
  bctx.stroke();
  bctx.fillStyle = '#fde68a';
  bctx.font = 'bold 26px Georgia, serif';
  bctx.textAlign = 'center';
  bctx.fillText('ATLAS', 64, 134);
  bctx.font = 'bold 11px sans-serif';
  bctx.fillText('INDIA', 64, 156);
  const atlasHeadBadgeMap = new THREE.CanvasTexture(badgeCanvas);
  atlasHeadBadgeMap.colorSpace = THREE.SRGBColorSpace;
  atlasHeadBadgeMap.anisotropy = maxAnisotropy;

  // 5. Classic gold & red pinstripe top-tube decal
  const decalCanvas = document.createElement('canvas');
  decalCanvas.width = 512;
  decalCanvas.height = 64;
  const dctx = decalCanvas.getContext('2d')!;
  dctx.clearRect(0, 0, 512, 64);
  dctx.fillStyle = '#0d1014';
  dctx.fillRect(0, 0, 512, 64);
  dctx.fillStyle = '#d4a442';
  dctx.fillRect(0, 10, 512, 3);
  dctx.fillRect(0, 51, 512, 3);
  dctx.fillStyle = '#991b1b';
  dctx.fillRect(0, 15, 512, 2);
  dctx.fillRect(0, 47, 512, 2);
  dctx.fillStyle = '#e5be62';
  dctx.font = 'bold 26px Georgia, serif';
  dctx.textAlign = 'center';
  dctx.textBaseline = 'middle';
  dctx.fillText('A T L A S  ·  S U P E R', 256, 33);
  const atlasGoldDecalMap = new THREE.CanvasTexture(decalCanvas);
  atlasGoldDecalMap.colorSpace = THREE.SRGBColorSpace;
  atlasGoldDecalMap.anisotropy = maxAnisotropy;

  return {
    tireBump,
    contactShadow,
    atlasChaincaseMap,
    atlasHeadBadgeMap,
    atlasGoldDecalMap,
    dispose: () => {
      tireBump.dispose();
      contactShadow.dispose();
      atlasChaincaseMap.dispose();
      atlasHeadBadgeMap.dispose();
      atlasGoldDecalMap.dispose();
    },
  };
}

export interface OledScreenHandle {
  texture: THREE.CanvasTexture;
  update: (bike: BikeState) => void;
  dispose: () => void;
}

export function createOledScreenTexture(maxAnisotropy: number): OledScreenHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  const update = (bike: BikeState) => {
    ctx.fillStyle = '#05080d';
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle =
      bike.eStopActive || bike.theftAlarm || bike.physics.fallen
        ? '#ef4444'
        : bike.locked
          ? '#f59e0b'
          : bike.regenWatts > 5
            ? '#10b981'
            : '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 120);

    ctx.font = 'bold 16px monospace';
    ctx.fillStyle =
      bike.eStopActive || bike.theftAlarm || bike.physics.fallen
        ? '#f87171'
        : bike.locked
          ? '#fbbf24'
          : '#38bdf8';
    const modeLabel = bike.physics.fallen
      ? 'TIPPED'
      : bike.eStopActive
        ? 'E-STOP'
        : bike.theftAlarm
          ? 'ALARM'
          : bike.locked
            ? 'LOCKED'
            : bike.mode === 'route'
              ? 'NAV ROUTE'
              : 'FOLLOW';
    ctx.fillText(modeLabel, 14, 26);

    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(bike.batteryPct)}%`, 242, 26);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(14, 34, 228, 8);
    ctx.fillStyle =
      bike.batteryPct < 20 ? '#ef4444' : bike.regenWatts > 5 ? '#10b981' : '#38bdf8';
    ctx.fillRect(14, 34, Math.max(4, (228 * bike.batteryPct) / 100), 8);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 42px monospace';
    ctx.fillText((bike.speed * 3.6).toFixed(1), 14, 88);
    ctx.font = '15px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('km/h', 120, 86);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px monospace';
    const rollDeg = ((bike.rollAngle * 180) / Math.PI).toFixed(1);
    ctx.fillText(`ROLL ${rollDeg}°`, 242, 66);
    if (bike.regenWatts > 5) {
      ctx.fillStyle = '#34d399';
      ctx.fillText(`+${Math.round(bike.regenWatts)}W REG`, 242, 90);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`FW ${Math.round(Math.abs(bike.physics.flywheelRpmLeft))}rpm`, 242, 90);
    }
    ctx.textAlign = 'left';

    ctx.fillStyle = '#64748b';
    ctx.font = '12px monospace';
    const bottleTag = bike.bottleReveal ? 'REVEAL' : 'STEALTH';
    ctx.fillText(
      bike.avoidanceActive
        ? `AVOID · ${bike.physics.steerActualDeg.toFixed(0)}°`
        : `ATLAS · ${bottleTag} · ${bike.batteryVoltage.toFixed(1)}V`,
      14,
      114
    );

    texture.needsUpdate = true;
  };

  return {
    texture,
    update,
    dispose: () => texture.dispose(),
  };
}
