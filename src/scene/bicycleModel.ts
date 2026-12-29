import * as THREE from 'three';
import type { Obstacle } from '../sim/physics';
import type { ProceduralTextures, OledScreenHandle } from './textures';

export interface StealthBottleRig {
  shellGroup: THREE.Group;
  shellMat: THREE.MeshPhysicalMaterial;
  rotorGroup: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  side: -1 | 1;
}

export interface BicycleRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  steerGroup: THREE.Group;
  rearWheel: THREE.Group;
  frontWheel: THREE.Group;
  crankGroup: THREE.Group;
  bottles: StealthBottleRig[];
  pushArmPivot: THREE.Group;
  pushArmExt: THREE.Mesh;
  steerMotorCoverMat: THREE.MeshPhysicalMaterial;
  batteryStripMat: THREE.MeshStandardMaterial;
  tailLightMat: THREE.MeshStandardMaterial;
  eStopCapMesh: THREE.Mesh;
  visionConeMesh: THREE.Mesh;
  oled: OledScreenHandle;
  dispose: () => void;
}

export interface RiderRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torsoGroup: THREE.Group;
  leftThigh: THREE.Group;
  leftKnee: THREE.Group;
  rightThigh: THREE.Group;
  rightKnee: THREE.Group;
  leftUpperArm: THREE.Group;
  leftElbow: THREE.Group;
  rightUpperArm: THREE.Group;
  rightElbow: THREE.Group;
  targetRing: THREE.Mesh;
  dispose: () => void;
}

function addTubeBetween(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radiusTop: number,
  radiusBottom: number,
  mat: THREE.Material,
  track: <T extends { dispose: () => void }>(x: T) => T,
  radialSegments = 12,
  castShadow = true
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.001, dir.length());
  const geo = track(new THREE.CylinderGeometry(radiusTop, radiusBottom, len, radialSegments));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Realistic 2-LITER (Ø114mm × 270mm) brushed stainless-steel water flask hiding a heavy Ø104mm EN8 flywheel rotor */
function createStealthBottle(
  parent: THREE.Object3D,
  pos: THREE.Vector3,
  side: -1 | 1,
  track: <T extends { dispose: () => void }>(x: T) => T,
  materials: {
    chrome: THREE.Material;
    brass: THREE.Material;
    copper: THREE.Material;
    dark: THREE.Material;
    accent: THREE.Material;
  }
): StealthBottleRig {
  const bottleRoot = new THREE.Group();
  bottleRoot.position.copy(pos);
  parent.add(bottleRoot);

  // Heavy-duty dual-band bolt-on steel flask cage (stays anchored when shell slides open!)
  const cageRingGeo = track(new THREE.TorusGeometry(0.061, 0.0048, 8, 24));
  for (const ry of [-0.095, 0.055]) {
    const ring = new THREE.Mesh(cageRingGeo, materials.chrome);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    bottleRoot.add(ring);
  }
  const cageSpine = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.013, 0.27, 0.013)),
    materials.chrome
  );
  cageSpine.position.set(0, -0.02, -side * 0.061);
  bottleRoot.add(cageSpine);
  const cageFoot = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.058, 0.058, 0.009, 20)),
    materials.chrome
  );
  cageFoot.position.y = -0.145;
  bottleRoot.add(cageFoot);

  // Hidden heavy internal 2L reaction wheel (Ø104mm EN8 steel rim + pancake BLDC stator core!)
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, -0.03, 0);
  bottleRoot.add(rotorGroup);

  const stator = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.033, 0.033, 0.068, 18)),
    materials.copper
  );
  stator.position.y = -0.038;
  bottleRoot.add(stator);

  // Machined Ø104mm × 42mm EN8 steel outer-rim flywheel disc (2.6 kg each!)
  const disc = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.052, 0.052, 0.044, 28)),
    materials.brass
  );
  disc.position.y = 0.016;
  rotorGroup.add(disc);
  const rimBarGeo = track(new THREE.BoxGeometry(0.106, 0.048, 0.015));
  for (let i = 0; i < 3; i++) {
    const bar = new THREE.Mesh(rimBarGeo, materials.dark);
    bar.rotation.y = (i * Math.PI) / 3;
    bar.position.y = 0.016;
    rotorGroup.add(bar);
  }
  const glowRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.053, 0.0038, 6, 24)),
    materials.accent
  );
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.039;
  rotorGroup.add(glowRing);

  const topCapPin = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 10)),
    materials.chrome
  );
  topCapPin.position.y = 0.072;
  bottleRoot.add(topCapPin);

  // Outer brushed stainless-steel 2-LITER flask shell (LatheGeometry Ø118mm)
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.142),
    new THREE.Vector2(0.055, -0.142),
    new THREE.Vector2(0.059, -0.128),
    new THREE.Vector2(0.059, 0.072),
    new THREE.Vector2(0.053, 0.095),
    new THREE.Vector2(0.036, 0.118),
    new THREE.Vector2(0.035, 0.138),
    new THREE.Vector2(0.001, 0.138),
  ];
  const shellGeo = track(new THREE.LatheGeometry(profile, 28));
  const shellMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.35,
      clearcoatRoughness: 0.22,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    })
  );
  const shellGroup = new THREE.Group();
  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  shellMesh.renderOrder = 3;
  shellGroup.add(shellMesh);

  // Matte black twist-off wide-mouth thermos cap with carry handle
  const cap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.038, 0.039, 0.038, 20)),
    materials.dark
  );
  cap.position.y = 0.154;
  shellGroup.add(cap);

  const loop = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.020, 0.0045, 6, 14)),
    materials.dark
  );
  loop.position.set(0, 0.18, 0);
  loop.rotation.y = Math.PI / 2;
  shellGroup.add(loop);

  // Subtle grip band + "2L" steel proportion collar
  const band = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0598, 0.0598, 0.024, 24, 1, true)),
    materials.dark
  );
  band.position.y = -0.048;
  shellGroup.add(band);

  bottleRoot.add(shellGroup);

  return {
    shellGroup,
    shellMat,
    rotorGroup,
    baseX: pos.x,
    baseY: pos.y,
    baseZ: pos.z,
    side,
  };
}

/**
 * Authentic 22" Old Atlas Goldline Super Indian Roadster (28" x 1-1/2" Westwood wheels)
 * Features: parallel double top tubes w/ gold pinstripes, ATLAS brass crest head badge,
 * full enclosed teardrop steel chaincase, cottered cranks & rubber block pedals,
 * mechanical rod-and-stirrup brakes, deep mudguards w/ white rear tail & twin wire stays,
 * rear stamped luggage carrier & fold-up center kickstand, sprung leather mattress saddle,
 * swept North-Road handlebars w/ ribbed grips & brass bell, bottle dynamo & bullet headlamp,
 * hidden quill-stem steering actuator, and twin stealth steel water-bottle flywheels!
 */
export function buildAtlasBicycleRig(
  textures: ProceduralTextures,
  oled: OledScreenHandle
): BicycleRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  const wheelRadius = 0.365; // Classic 28" roadster tire outer radius

  const frameBlack = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0d1015, // High-gloss classic black enamel
      metalness: 0.45,
      roughness: 0.22,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
    })
  );

  const goldPinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4a442,
      metalness: 0.85,
      roughness: 0.24,
    })
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6ecf3,
      metalness: 0.96,
      roughness: 0.13,
    })
  );

  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1c222b,
      metalness: 0.72,
      roughness: 0.42,
    })
  );

  const whiteTailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.38,
      metalness: 0.05,
    })
  );

  const leatherMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4d2a19, // Deep oiled saddle leatherette
      roughness: 0.62,
      metalness: 0.05,
    })
  );

  const rubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x14171b,
      roughness: 0.9,
      metalness: 0.04,
      bumpMap: textures.tireBump,
      bumpScale: 0.011,
    })
  );

  const gripRubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x181b20,
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4a455,
      metalness: 0.92,
      roughness: 0.22,
    })
  );

  const copperMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb86b3a,
      metalness: 0.85,
      roughness: 0.32,
    })
  );

  const batteryPackMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111822,
      metalness: 0.28,
      roughness: 0.62,
    })
  );

  const batteryStripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.1,
    })
  );

  const steerMotorCoverMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1f2937,
      metalness: 0.78,
      roughness: 0.28,
      transparent: true,
      opacity: 1.0,
    })
  );

  const eStopRed = track(
    new THREE.MeshStandardMaterial({
      color: 0xff2e2e,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.75,
      metalness: 0.08,
      roughness: 0.28,
    })
  );

  const tailLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 1.15,
      roughness: 0.22,
    })
  );

  const lensMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      metalness: 0.2,
      roughness: 0.06,
      clearcoat: 1.0,
    })
  );

  const oledMat = track(new THREE.MeshBasicMaterial({ map: oled.texture }));

  const chaincaseFaceMat = track(
    new THREE.MeshPhysicalMaterial({
      map: textures.atlasChaincaseMap,
      metalness: 0.35,
      roughness: 0.26,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    })
  );

  const headBadgeMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.atlasHeadBadgeMap,
      metalness: 0.55,
      roughness: 0.28,
    })
  );

  const goldDecalMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.atlasGoldDecalMap,
      metalness: 0.4,
      roughness: 0.25,
    })
  );

  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  // Grounded contact shadow beneath both 28" wheels
  const shadowMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2.15, 0.85)),
    track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.58,
      })
    )
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.set(0, 0.015, 0);
  root.add(shadowMesh);

  // Authentic Old Atlas 22" Roadster frame coordinates (70° head/seat angles, long 490mm chainstays!)
  const rearAxle = new THREE.Vector3(-0.60, wheelRadius, 0);
  const frontAxle = new THREE.Vector3(0.555, wheelRadius, 0);
  const bb = new THREE.Vector3(-0.10, 0.305, 0);
  const seatCluster = new THREE.Vector3(-0.30, 0.845, 0);
  const headBottom = new THREE.Vector3(0.41, 0.72, 0);
  const headTop = new THREE.Vector3(0.335, 0.94, 0);

  // ---- MAIN DIAMOND DOUBLE-BAR FRAME ----
  addTubeBetween(leanGroup, bb, seatCluster, 0.0175, 0.0185, frameBlack, track); // seat tube
  addTubeBetween(leanGroup, seatCluster, headTop, 0.0165, 0.0165, frameBlack, track); // upper horizontal bar
  // Parallel secondary top bar ("D/B - Double Beam" signature Atlas truss!)
  const midSeat = new THREE.Vector3(seatCluster.x + 0.025, seatCluster.y - 0.088, 0);
  const midHead = new THREE.Vector3(headBottom.x - 0.025, headBottom.y + 0.132, 0);
  addTubeBetween(leanGroup, midSeat, midHead, 0.0145, 0.0145, frameBlack, track);
  // Twin vertical spacer struts? No, authentic Atlas has clean parallel double bar with lugged junctions!
  addTubeBetween(leanGroup, bb, headBottom, 0.0195, 0.0195, frameBlack, track); // down tube
  addTubeBetween(leanGroup, headBottom, headTop, 0.0225, 0.0225, frameBlack, track); // long roadster head tube

  // Classic gold-striped side decal strip along upper top tube & down tube
  const topTubeDir = new THREE.Vector3().subVectors(headTop, seatCluster);
  const topLen = topTubeDir.length() * 0.62;
  const topAngle = Math.atan2(topTubeDir.y, topTubeDir.x);
  for (const s of [-1, 1]) {
    const strip = new THREE.Mesh(track(new THREE.PlaneGeometry(topLen, 0.028)), goldDecalMat);
    strip.position
      .copy(seatCluster)
      .addScaledVector(topTubeDir, 0.52)
      .add(new THREE.Vector3(0, 0, s * 0.0172));
    strip.rotation.z = topAngle;
    strip.rotation.y = s === 1 ? 0 : Math.PI;
    leanGroup.add(strip);
  }

  // Classic gold pinstripe rings at lugs (seat cluster, head lugs, bottom bracket)
  const addLugRing = (pos: THREE.Vector3, rotZ: number, r = 0.022) => {
    const ring = new THREE.Mesh(
      track(new THREE.CylinderGeometry(r, r, 0.014, 16)),
      goldPinMat
    );
    ring.position.copy(pos);
    ring.rotation.z = rotZ;
    leanGroup.add(ring);
  };
  addLugRing(new THREE.Vector3(headBottom.x - 0.008, headBottom.y + 0.024, 0), 0.33, 0.0255);
  addLugRing(new THREE.Vector3(headTop.x + 0.008, headTop.y - 0.024, 0), 0.33, 0.0255);
  addLugRing(new THREE.Vector3(seatCluster.x + 0.01, seatCluster.y - 0.028, 0), 0.35, 0.021);
  addLugRing(midSeat, 0.35, 0.020);

  // Brass Head-Tube Crest Badge ("ATLAS INDIA") facing forward on head tube!
  const badge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.088, 12, 1, true, -0.7, 1.4)), headBadgeMat);
  badge.position.set(0.376, 0.832, 0);
  badge.rotation.z = 0.33;
  badge.rotation.y = Math.PI / 2;
  leanGroup.add(badge);

  // Long classic seatstays & chainstays
  for (const side of [-1, 1]) {
    addTubeBetween(
      leanGroup,
      new THREE.Vector3(rearAxle.x, rearAxle.y, side * 0.068),
      new THREE.Vector3(seatCluster.x, seatCluster.y - 0.025, side * 0.022),
      0.0095,
      0.0095,
      frameBlack,
      track,
      10
    );
    addTubeBetween(
      leanGroup,
      new THREE.Vector3(rearAxle.x, rearAxle.y, side * 0.068),
      new THREE.Vector3(bb.x, bb.y + 0.015, side * 0.028),
      0.0115,
      0.0115,
      frameBlack,
      track,
      10
    );
  }

  // ---- ICONIC FULL ENCLOSED TEARDROP STEEL CHAINCASE (RIGHT SIDE +Z) ----
  const ccShape = new THREE.Shape();
  // Front circular housing around 48T chainring -> smooth tapering body -> rear rounded sprocket cap
  ccShape.absarc(0, 0, 0.112, -Math.PI * 0.45, Math.PI * 0.45, false);
  ccShape.lineTo(-0.48, 0.064);
  ccShape.absarc(-0.50, 0.06, 0.064, Math.PI * 0.45, Math.PI * 1.55, false);
  ccShape.lineTo(0, -0.112);
  const ccGeo = track(
    new THREE.ExtrudeGeometry(ccShape, {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
    })
  );
  const chaincase = new THREE.Mesh(ccGeo, frameBlack);
  chaincase.position.set(bb.x, bb.y, 0.045);
  chaincase.castShadow = true;
  chaincase.receiveShadow = true;
  leanGroup.add(chaincase);

  // Outer "ATLAS GOLDLINE SUPER" pinstripe emblem panel on the chaincase face
  const ccPanel = new THREE.Mesh(track(new THREE.PlaneGeometry(0.46, 0.115)), chaincaseFaceMat);
  ccPanel.position.set(bb.x - 0.24, bb.y + 0.025, 0.096);
  ccPanel.rotation.z = -0.105;
  leanGroup.add(ccPanel);

  // ---- COTTERED CRANKS & RUBBER BLOCK PEDALS (ROTATING!) ----
  const crankGroup = new THREE.Group();
  crankGroup.position.copy(bb);
  leanGroup.add(crankGroup);

  const bbAxle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.015, 0.015, 0.165, 14)),
    chromeMat
  );
  bbAxle.rotation.x = Math.PI / 2;
  crankGroup.add(bbAxle);

  for (const side of [-1, 1]) {
    const dir = side === 1 ? 1 : -1;
    const armLen = 0.172;
    // Clear the full enclosed teardrop chaincase face on the right side (+Z)
    const armZ = side === 1 ? 0.112 : -0.092;
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, armLen, 0.012)), chromeMat);
    arm.position.set(0, dir * (armLen / 2), armZ);
    arm.castShadow = true;
    crankGroup.add(arm);

    // Classic cotter pin collar boss
    const boss = new THREE.Mesh(track(new THREE.CylinderGeometry(0.017, 0.017, 0.022, 12)), chromeMat);
    boss.rotation.x = Math.PI / 2;
    boss.position.set(0, 0, armZ);
    crankGroup.add(boss);

    // Pedal spindle + metal-framed rubber block pedal
    const spindle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0055, 0.0055, 0.088, 8)), chromeMat);
    spindle.rotation.x = Math.PI / 2;
    spindle.position.set(0, dir * (armLen - 0.01), armZ + side * 0.043);
    crankGroup.add(spindle);

    const pedalBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.098, 0.026, 0.068)), gripRubberMat);
    pedalBody.position.set(0, dir * (armLen - 0.01), armZ + side * 0.053);
    crankGroup.add(pedalBody);

    const pedalCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.102, 0.008, 0.072)), chromeMat);
    pedalCap.position.set(0, dir * (armLen - 0.01), armZ + side * 0.053);
    crankGroup.add(pedalCap);
  }

  // ---- DEEP VALANCE REAR STEEL MUDGUARD + WHITE TAIL + STAYS + JEWEL REFLECTOR ----
  const rearFenderR = wheelRadius + 0.026;
  const rearFender = new THREE.Mesh(
    track(new THREE.TorusGeometry(rearFenderR, 0.027, 10, 32, Math.PI * 1.18)),
    frameBlack
  );
  rearFender.position.copy(rearAxle);
  rearFender.scale.set(1, 1, 1.05);
  rearFender.rotation.z = -0.18;
  rearFender.castShadow = true;
  leanGroup.add(rearFender);

  // Classic Indian roadster bright WHITE painted rear mudguard tail patch!
  const whiteTail = new THREE.Mesh(
    track(new THREE.TorusGeometry(rearFenderR + 0.001, 0.0278, 10, 16, 0.44)),
    whiteTailMat
  );
  whiteTail.position.copy(rearAxle);
  whiteTail.scale.set(1, 1, 1.06);
  whiteTail.rotation.z = Math.PI - 0.18;
  leanGroup.add(whiteTail);

  // Classic round red glass reflector mounted on white rear mudguard tail
  const reflectorHousing = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.024, 0.028, 0.018, 16)),
    chromeMat
  );
  reflectorHousing.rotation.z = Math.PI / 2 - 0.25;
  reflectorHousing.position.set(rearAxle.x - rearFenderR - 0.014, rearAxle.y + 0.055, 0);
  leanGroup.add(reflectorHousing);
  const reflectorJewel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 16)),
    tailLightMat
  );
  reflectorJewel.rotation.z = Math.PI / 2 - 0.25;
  reflectorJewel.position.set(rearAxle.x - rearFenderR - 0.024, rearAxle.y + 0.057, 0);
  leanGroup.add(reflectorJewel);

  // Fanning wire mudguard stays (flush inside mudguard lip)
  for (const side of [-1, 1]) {
    const axlePt = new THREE.Vector3(rearAxle.x, rearAxle.y, side * 0.068);
    for (const ang of [Math.PI * 0.80, Math.PI * 1.01]) {
      const tip = new THREE.Vector3(
        rearAxle.x + Math.cos(ang) * (rearFenderR - 0.006),
        rearAxle.y + Math.sin(ang) * (rearFenderR - 0.006),
        side * 0.028
      );
      addTubeBetween(leanGroup, axlePt, tip, 0.0032, 0.0032, chromeMat, track, 6, false);
    }
  }

  // ---- HEAVY-DUTY STAMPED REAR ATLAS LUGGAGE CARRIER + FOLDED STAND ----
  const rackY = wheelRadius * 2 + 0.088;
  const rackPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.49, 0.015, 0.175)),
    frameBlack
  );
  rackPlate.position.set(-0.62, rackY, 0);
  rackPlate.castShadow = true;
  leanGroup.add(rackPlate);

  // Gold stamped longitudinal ribs on Atlas carrier top plate
  for (const rz of [-0.052, 0, 0.052]) {
    const rib = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.007, 0.016)), darkSteelMat);
    rib.position.set(-0.62, rackY + 0.01, rz);
    leanGroup.add(rib);
  }
  // Carrier perimeter rail & rolled rear grab bar
  for (const side of [-1, 1]) {
    addTubeBetween(
      leanGroup,
      new THREE.Vector3(-0.37, rackY + 0.005, side * 0.088),
      new THREE.Vector3(-0.87, rackY + 0.005, side * 0.088),
      0.007,
      0.007,
      frameBlack,
      track,
      8
    );
    // Heavy diagonal struts bolted down to rear axle!
    addTubeBetween(
      leanGroup,
      new THREE.Vector3(rearAxle.x, rearAxle.y, side * 0.072),
      new THREE.Vector3(-0.79, rackY, side * 0.085),
      0.0075,
      0.0075,
      frameBlack,
      track,
      8
    );
    addTubeBetween(
      leanGroup,
      new THREE.Vector3(seatCluster.x - 0.015, seatCluster.y - 0.035, side * 0.03),
      new THREE.Vector3(-0.38, rackY, side * 0.085),
      0.0075,
      0.0075,
      frameBlack,
      track,
      8
    );
  }
  // Folded-up iconic Atlas rear steel stand tucked along rear wheel
  for (const side of [-1, 1]) {
    addTubeBetween(
      leanGroup,
      new THREE.Vector3(rearAxle.x - 0.01, rearAxle.y - 0.015, side * 0.078),
      new THREE.Vector3(-0.92, 0.42, side * 0.115),
      0.007,
      0.007,
      darkSteelMat,
      track,
      8,
      false
    );
  }
  addTubeBetween(
    leanGroup,
    new THREE.Vector3(-0.92, 0.42, -0.115),
    new THREE.Vector3(-0.92, 0.42, 0.115),
    0.007,
    0.007,
    darkSteelMat,
    track,
    8,
    false
  );

  // LOW-CENTER 36V 15Ah Li-ion battery pack mounted INSIDE the lower diamond triangle above the bottom bracket!
  // Lowers total CG from 0.56m -> 0.48m, cuts tip-over torque ~23%, and frees the classic rear Atlas rack!
  const lowBattGroup = new THREE.Group();
  lowBattGroup.position.set(0.09, 0.46, 0);
  lowBattGroup.rotation.z = 0.68; // Aligned parallel with down tube
  leanGroup.add(lowBattGroup);

  const triBatt = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.096, 0.088)),
    batteryPackMat
  );
  triBatt.castShadow = true;
  triBatt.receiveShadow = true;
  lowBattGroup.add(triBatt);

  const battStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.012, 0.094)),
    batteryStripMat
  );
  battStrip.position.set(0, 0.014, 0);
  lowBattGroup.add(battStrip);

  // Two sleek stainless hose-clamp mounting straps around down tube
  for (const sx of [-0.10, 0.10]) {
    const strap = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.018, 0.106, 0.095)),
      darkSteelMat
    );
    strap.position.set(sx, 0, 0);
    lowBattGroup.add(strap);
  }

  // Subtle rubber bumper pads on both bar ends for soft 68° lay-down ground contact
  // (mounted on handlebar section below)

  // ---- MOTORIZED SELF-RIGHTING SIDE PUSH-ARM (tucked cleanly beneath chainstay when riding!) ----
  const pushArmPivot = new THREE.Group();
  pushArmPivot.position.set(-0.24, 0.235, 0.088);
  leanGroup.add(pushArmPivot);

  const armHousing = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.020, 0.020, 0.068, 12)),
    darkSteelMat
  );
  armHousing.rotation.x = Math.PI / 2;
  pushArmPivot.add(armHousing);

  const armTube = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.011, 0.011, 0.36, 10)),
    darkSteelMat
  );
  armTube.rotation.z = Math.PI / 2;
  armTube.position.set(-0.18, 0, 0.012);
  armTube.castShadow = true;
  pushArmPivot.add(armTube);

  const pushArmExt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.009, 0.009, 0.30, 10)),
    goldPinMat
  );
  pushArmExt.rotation.z = Math.PI / 2;
  pushArmExt.position.set(-0.34, 0, 0.012);
  pushArmExt.castShadow = true;
  pushArmPivot.add(pushArmExt);

  const armFoot = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.072, 0.020, 0.060)),
    gripRubberMat
  );
  armFoot.position.set(-0.16, 0, 0);
  pushArmExt.add(armFoot);

  // ---- CLASSIC WIDE SPRUNG LEATHER MATTRESS SADDLE (REAR COIL SPRINGS + NOSE LOOP) ----
  const seatTop = new THREE.Vector3(-0.325, 0.99, 0);
  addTubeBetween(leanGroup, seatCluster, seatTop, 0.013, 0.013, chromeMat, track);
  const seatChassis = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.21, 0.014, 0.14)),
    darkSteelMat
  );
  seatChassis.position.set(seatTop.x - 0.03, seatTop.y + 0.01, 0);
  leanGroup.add(seatChassis);

  // Sculpted wide pear-shaped leather saddle top
  const saddleTop = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.088, 0.135, 0.28, 18)),
    leatherMat
  );
  saddleTop.rotation.z = Math.PI / 2;
  saddleTop.scale.set(0.30, 1.0, 1.04);
  saddleTop.position.set(seatTop.x - 0.02, seatTop.y + 0.068, 0);
  saddleTop.castShadow = true;
  leanGroup.add(saddleTop);

  // Twin big rear chrome barrel coil springs (stacked torus coils!)
  const coilGeo = track(new THREE.TorusGeometry(0.022, 0.0045, 7, 14));
  for (const side of [-1, 1]) {
    for (let c = 0; c < 4; c++) {
      const coil = new THREE.Mesh(coilGeo, chromeMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(seatTop.x - 0.11, seatTop.y + 0.004 + c * 0.013, side * 0.068);
      leanGroup.add(coil);
    }
  }
  // Under-nose hairpin coil spring
  const noseSpring = new THREE.Mesh(track(new THREE.TorusGeometry(0.016, 0.004, 6, 12)), chromeMat);
  noseSpring.position.set(seatTop.x + 0.095, seatTop.y + 0.032, 0);
  leanGroup.add(noseSpring);

  // Rear rod-brake pull rod running cleanly beneath down tube toward rear wheel
  addTubeBetween(
    leanGroup,
    new THREE.Vector3(headBottom.x - 0.02, headBottom.y - 0.025, 0.026),
    new THREE.Vector3(bb.x, bb.y - 0.032, 0.026),
    0.0032,
    0.0032,
    chromeMat,
    track,
    6,
    false
  );
  addTubeBetween(
    leanGroup,
    new THREE.Vector3(bb.x, bb.y - 0.032, 0.026),
    new THREE.Vector3(rearAxle.x + 0.14, rearAxle.y - 0.09, 0.045),
    0.0032,
    0.0032,
    chromeMat,
    track,
    6,
    false
  );

  // ---- TWIN 2-LITER STEALTH STAINLESS-STEEL WATER BOTTLES (DISGUISED Ø104mm FLYWHEELS!) ----
  const bottleMats = {
    chrome: chromeMat,
    brass: brassMat,
    copper: copperMat,
    dark: darkSteelMat,
    accent: batteryStripMat,
  };
  const bottles: StealthBottleRig[] = [
    createStealthBottle(leanGroup, new THREE.Vector3(-0.62, 0.56, -0.172), -1, track, bottleMats),
    createStealthBottle(leanGroup, new THREE.Vector3(-0.62, 0.56, 0.172), 1, track, bottleMats),
  ];

  // ---- HIDDEN QUILL-STEM STEERING ACTUATOR (worm-gear motor + GT2 pulley collar behind head tube!) ----
  const steerMotorGroup = new THREE.Group();
  steerMotorGroup.position.set(headBottom.x - 0.068, headBottom.y + 0.11, 0);
  steerMotorGroup.rotation.z = 0.33;
  leanGroup.add(steerMotorGroup);

  const steerMotorBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.029, 0.029, 0.092, 16)),
    steerMotorCoverMat
  );
  steerMotorBody.position.set(-0.02, 0, 0);
  steerMotorGroup.add(steerMotorBody);

  const steerPulley = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.035, 0.035, 0.018, 20)),
    brassMat
  );
  steerPulley.position.set(0.066, 0.09, 0);
  steerMotorGroup.add(steerPulley);

  const gt2Belt = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.082, 0.014, 0.044)),
    gripRubberMat
  );
  gt2Belt.position.set(0.022, 0.055, 0);
  gt2Belt.rotation.z = 0.55;
  steerMotorGroup.add(gt2Belt);

  // ---- 28" WESTWOOD STEEL WHEELS (18 DENSE CROSS-LACED SPOKES!) ----
  const tireGeo = track(new THREE.TorusGeometry(wheelRadius - 0.025, 0.025, 14, 40));
  const rimGeo = track(new THREE.TorusGeometry(wheelRadius - 0.046, 0.011, 10, 36));
  const spokeGeo = track(new THREE.CylinderGeometry(0.0018, 0.0018, (wheelRadius - 0.05) * 2, 5));

  const createWheel = (isRearHubMotor: boolean): THREE.Group => {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    w.add(tire);
    w.add(new THREE.Mesh(rimGeo, chromeMat));

    // Dense 18-pair spoked silhouette characteristic of 28" Indian roadsters
    const spokePairs = 18;
    for (let i = 0; i < spokePairs; i++) {
      const sp = new THREE.Mesh(spokeGeo, chromeMat);
      sp.rotation.z = (i * Math.PI) / spokePairs;
      sp.position.z = (i % 2 === 0 ? 1 : -1) * 0.012;
      w.add(sp);
    }

    if (isRearHubMotor) {
      const hub = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.112, 0.112, 0.082, 24)),
        darkSteelMat
      );
      hub.rotation.x = Math.PI / 2;
      hub.castShadow = true;
      w.add(hub);
      for (const s of [-1, 1]) {
        const ring = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.095, 0.007, 8, 24)),
          chromeMat
        );
        ring.position.z = s * 0.042;
        w.add(ring);
        const rr = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.068, 0.0045, 8, 24)),
          batteryStripMat
        );
        rr.position.z = s * 0.045;
        w.add(rr);
      }
    } else {
      const hub = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.028, 0.028, 0.088, 16)),
        chromeMat
      );
      hub.rotation.x = Math.PI / 2;
      w.add(hub);
    }
    return w;
  };

  const rearWheel = createWheel(true);
  rearWheel.position.copy(rearAxle);
  leanGroup.add(rearWheel);

  // ---- ACTIVE STEERING ASSEMBLY (FORK, MUDGUARD, BOTTLE DYNAMO, HEADLAMP, ROD BRAKES, HANDLEBARS) ----
  const steerGroup = new THREE.Group();
  steerGroup.position.copy(headBottom);
  leanGroup.add(steerGroup);

  const localFrontAxle = new THREE.Vector3().subVectors(frontAxle, headBottom);
  const localHeadTop = new THREE.Vector3().subVectors(headTop, headBottom);

  // Slightly forward-raked classic Atlas steel fork blades + chrome crown cap
  for (const side of [-1, 1]) {
    const forkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.01, side * 0.056),
      new THREE.Vector3(localFrontAxle.x * 0.55, localFrontAxle.y * 0.62, side * 0.056),
      new THREE.Vector3(localFrontAxle.x, localFrontAxle.y, side * 0.056),
    ]);
    const blade = new THREE.Mesh(
      track(new THREE.TubeGeometry(forkCurve, 12, 0.0125, 10, false)),
      frameBlack
    );
    blade.castShadow = true;
    steerGroup.add(blade);
  }
  const crown = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.028, 0.14)), chromeMat);
  crown.position.set(0, 0.01, 0);
  steerGroup.add(crown);

  // Deep curved front steel mudguard + fanning wire stays
  const frontFenderR = wheelRadius + 0.025;
  const frontFender = new THREE.Mesh(
    track(new THREE.TorusGeometry(frontFenderR, 0.026, 10, 30, Math.PI * 0.96)),
    frameBlack
  );
  frontFender.position.copy(localFrontAxle);
  frontFender.scale.set(1, 1, 1.04);
  frontFender.rotation.z = 0.28;
  frontFender.castShadow = true;
  steerGroup.add(frontFender);

  for (const side of [-1, 1]) {
    const fAxlePt = new THREE.Vector3(localFrontAxle.x, localFrontAxle.y, side * 0.056);
    for (const ang of [Math.PI * 0.78, Math.PI * 0.96]) {
      const tip = new THREE.Vector3(
        localFrontAxle.x + Math.cos(ang) * (frontFenderR - 0.006),
        localFrontAxle.y + Math.sin(ang) * (frontFenderR - 0.006),
        side * 0.028
      );
      addTubeBetween(steerGroup, fAxlePt, tip, 0.003, 0.003, chromeMat, track, 6, false);
    }
  }

  // Vintage side-mounted chrome BOTTLE DYNAMO clamped to front fork blade (left side -Z)
  const dynamoBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.02, 0.024, 0.075, 14)),
    chromeMat
  );
  dynamoBody.position.set(0.04, -0.14, -0.072);
  dynamoBody.rotation.z = 0.42;
  steerGroup.add(dynamoBody);
  const dynamoWheel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.011, 0.011, 0.016, 10)),
    brassMat
  );
  dynamoWheel.position.set(0.056, -0.10, -0.068);
  dynamoWheel.rotation.z = 0.42;
  steerGroup.add(dynamoWheel);

  // Classic round chrome dynamo bullet headlamp (tapered dome backward, wide bezel forward; houses ESP32-CAM!)
  const lampBracket = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.014, 0.02)), chromeMat);
  lampBracket.position.set(0.036, 0.088, 0);
  steerGroup.add(lampBracket);

  const lampBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.028, 0.047, 0.102, 20)),
    chromeMat
  );
  lampBody.rotation.z = Math.PI / 2;
  lampBody.position.set(0.082, 0.106, 0);
  lampBody.castShadow = true;
  steerGroup.add(lampBody);

  const lampLens = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.043, 0.043, 0.012, 20)),
    lensMat
  );
  lampLens.rotation.z = Math.PI / 2;
  lampLens.position.set(0.132, 0.106, 0);
  steerGroup.add(lampLens);

  const frontWheel = createWheel(false);
  frontWheel.position.copy(localFrontAxle);
  steerGroup.add(frontWheel);

  // ---- QUILL STEM + NORTH-ROAD SWEPT CHROME HANDLEBARS + RIBBED GRIPS + BELL ----
  const barCenter = localHeadTop.clone().add(new THREE.Vector3(0.015, 0.13, 0));
  addTubeBetween(steerGroup, localHeadTop, barCenter, 0.0145, 0.015, chromeMat, track);
  const expanderNut = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.017, 0.017, 0.012, 6)),
    chromeMat
  );
  expanderNut.position.set(barCenter.x, barCenter.y + 0.012, 0);
  steerGroup.add(expanderNut);

  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(barCenter.x, barCenter.y, 0),
      new THREE.Vector3(barCenter.x + 0.042, barCenter.y + 0.032, side * 0.15),
      new THREE.Vector3(barCenter.x - 0.06, barCenter.y + 0.025, side * 0.25),
      new THREE.Vector3(barCenter.x - 0.165, barCenter.y + 0.015, side * 0.285),
    ]);
    const tube = new THREE.Mesh(
      track(new THREE.TubeGeometry(curve, 16, 0.013, 10, false)),
      chromeMat
    );
    tube.castShadow = true;
    steerGroup.add(tube);

    // Classic ribbed black rubber grip
    const grip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0185, 0.0185, 0.12, 12)),
      gripRubberMat
    );
    grip.rotation.z = Math.PI / 2;
    grip.rotation.y = side * -0.26;
    grip.position.set(barCenter.x - 0.125, barCenter.y + 0.018, side * 0.275);
    steerGroup.add(grip);

    // ---- ROD-BRAKE UNDER-BAR PULL LEVER & LINKAGE ----
    const leverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(barCenter.x - 0.02, barCenter.y - 0.015, side * 0.07),
      new THREE.Vector3(barCenter.x - 0.04, barCenter.y - 0.032, side * 0.19),
      new THREE.Vector3(barCenter.x - 0.115, barCenter.y - 0.022, side * 0.265),
    ]);
    steerGroup.add(
      new THREE.Mesh(track(new THREE.TubeGeometry(leverCurve, 10, 0.0042, 6, false)), chromeMat)
    );
    // Vertical rod connecting grip bar to lever pivot
    addTubeBetween(
      steerGroup,
      new THREE.Vector3(barCenter.x - 0.02, barCenter.y + 0.02, side * 0.075),
      new THREE.Vector3(barCenter.x - 0.02, barCenter.y - 0.018, side * 0.075),
      0.0036,
      0.0036,
      chromeMat,
      track,
      6,
      false
    );
  }

  // Front vertical steel ROD-BRAKE pull rod running down head-tube into horseshoe stirrup!
  addTubeBetween(
    steerGroup,
    new THREE.Vector3(barCenter.x + 0.026, barCenter.y - 0.018, 0),
    new THREE.Vector3(0.056, 0.015, 0),
    0.0035,
    0.0035,
    chromeMat,
    track,
    6,
    false
  );
  // Horseshoe front rim stirrup straddling front tire under crown!
  for (const side of [-1, 1]) {
    addTubeBetween(
      steerGroup,
      new THREE.Vector3(0.056, 0.015, 0),
      new THREE.Vector3(0.048, -0.055, side * 0.036),
      0.0032,
      0.0032,
      chromeMat,
      track,
      6,
      false
    );
    const pad = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.012, 0.012)), gripRubberMat);
    pad.position.set(0.048, -0.058, side * 0.034);
    steerGroup.add(pad);
  }

  // Classic shiny brass Atlas bicycle bell (right side)
  const bell = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.027, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    brassMat
  );
  bell.position.set(barCenter.x + 0.018, barCenter.y + 0.044, 0.135);
  steerGroup.add(bell);

  // Handlebar Emergency Stop red mushroom button (left side)
  const eStopBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.025, 0.028, 0.02, 16)),
    brassMat
  );
  eStopBase.position.set(barCenter.x + 0.01, barCenter.y + 0.028, -0.115);
  steerGroup.add(eStopBase);

  const eStopCapMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.03, 0.022, 0.023, 18)),
    eStopRed
  );
  eStopCapMesh.position.set(barCenter.x + 0.01, barCenter.y + 0.046, -0.115);
  eStopCapMesh.userData.restY = barCenter.y + 0.046;
  steerGroup.add(eStopCapMesh);

  // Handlebar OLED status display angled toward rear camera
  const oledBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.088, 0.018, 0.132)),
    darkSteelMat
  );
  oledBody.position.set(barCenter.x - 0.01, barCenter.y + 0.042, 0);
  oledBody.rotation.z = 0.62;
  steerGroup.add(oledBody);

  const oledFace = new THREE.Mesh(track(new THREE.PlaneGeometry(0.118, 0.062)), oledMat);
  oledFace.position.set(barCenter.x - 0.016, barCenter.y + 0.052, 0);
  oledFace.rotation.order = 'YXZ';
  oledFace.rotation.y = -Math.PI / 2;
  oledFace.rotation.x = -0.95;
  steerGroup.add(oledFace);

  // Subtle ground-level CV scan wedge from hidden headlamp lens
  const fanShape = new THREE.Shape();
  fanShape.moveTo(0, 0);
  fanShape.absarc(0, 0, 4.4, -0.46, 0.46, false);
  fanShape.lineTo(0, 0);
  const visionConeMesh = new THREE.Mesh(
    track(new THREE.ShapeGeometry(fanShape, 20)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.075,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  visionConeMesh.rotation.x = -Math.PI / 2;
  visionConeMesh.position.set(0.18, -0.685, 0);
  steerGroup.add(visionConeMesh);

  return {
    root,
    leanGroup,
    steerGroup,
    rearWheel,
    frontWheel,
    crankGroup,
    bottles,
    pushArmPivot,
    pushArmExt,
    steerMotorCoverMat,
    batteryStripMat,
    tailLightMat,
    eStopCapMesh,
    visionConeMesh,
    oled,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/** Realistic organic articulated walking rider character */
export function buildRiderRig(textures: ProceduralTextures): RiderRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  const shirtMat = track(
    new THREE.MeshStandardMaterial({ color: 0x335c6e, roughness: 0.84, metalness: 0.02 })
  );
  const pantsMat = track(
    new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.88, metalness: 0.02 })
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({ color: 0xb9825c, roughness: 0.62, metalness: 0.02 })
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.78, metalness: 0.04 })
  );
  const packMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.74, metalness: 0.06 })
  );
  const shoeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.7 })
  );
  const soleMat = track(
    new THREE.MeshStandardMaterial({ color: 0x2c323a, roughness: 0.9 })
  );
  const beaconMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    })
  );

  const root = new THREE.Group();

  const sh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.95, 0.95)),
    track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.52,
      })
    )
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.014;
  root.add(sh);

  const targetRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.52, 0.56, 36)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.y = 0.02;
  root.add(targetRing);

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.90;
  root.add(pelvis);

  const hipMesh = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.115, 0.14, 8, 16)),
    pantsMat
  );
  hipMesh.rotation.x = Math.PI / 2;
  hipMesh.scale.set(0.84, 1.0, 1.0);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.05;
  pelvis.add(torsoGroup);

  const torsoProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.135, 0.02),
    new THREE.Vector2(0.13, 0.14),
    new THREE.Vector2(0.155, 0.30),
    new THREE.Vector2(0.175, 0.44),
    new THREE.Vector2(0.145, 0.50),
    new THREE.Vector2(0.068, 0.52),
    new THREE.Vector2(0.01, 0.52),
  ];
  const torsoMesh = new THREE.Mesh(track(new THREE.LatheGeometry(torsoProfile, 22)), shirtMat);
  torsoMesh.scale.set(0.74, 1.0, 1.12);
  torsoMesh.castShadow = true;
  torsoGroup.add(torsoMesh);

  const shoulderBar = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.072, 0.27, 8, 14)),
    shirtMat
  );
  shoulderBar.rotation.x = Math.PI / 2;
  shoulderBar.position.set(0, 0.45, 0);
  shoulderBar.castShadow = true;
  torsoGroup.add(shoulderBar);

  const packBody = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.115, 0.22, 10, 18)),
    packMat
  );
  packBody.scale.set(0.62, 1.0, 1.08);
  packBody.position.set(-0.148, 0.29, 0);
  packBody.castShadow = true;
  torsoGroup.add(packBody);

  const tag = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.024, 0.12)), beaconMat);
  tag.position.set(-0.222, 0.33, 0);
  torsoGroup.add(tag);

  const neck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.048, 0.056, 0.11, 14)),
    skinMat
  );
  neck.position.set(0.008, 0.54, 0);
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0.012, 0.67, 0);
  torsoGroup.add(headGroup);

  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.108, 20, 18)), skinMat);
  cranium.scale.set(1.06, 1.14, 0.96);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const nose = new THREE.Mesh(track(new THREE.SphereGeometry(0.022, 10, 8)), skinMat);
  nose.scale.set(1.2, 1.3, 0.7);
  nose.position.set(0.11, -0.01, 0);
  headGroup.add(nose);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.026, 8, 8)), skinMat);
    ear.scale.set(0.6, 1.1, 0.45);
    ear.position.set(-0.01, -0.005, s * 0.098);
    headGroup.add(ear);
  }

  const hairTop = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.112, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    hairMat
  );
  hairTop.scale.set(1.07, 1.12, 0.98);
  hairTop.position.set(-0.01, 0.014, 0);
  hairTop.rotation.z = 0.22;
  headGroup.add(hairTop);

  const makeLeg = (z: number) => {
    const thigh = new THREE.Group();
    thigh.position.set(0, -0.03, z);
    pelvis.add(thigh);

    const thighMesh = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.072, 0.30, 8, 14)),
      pantsMat
    );
    thighMesh.position.y = -0.20;
    thighMesh.castShadow = true;
    thigh.add(thighMesh);

    const knee = new THREE.Group();
    knee.position.y = -0.41;
    thigh.add(knee);

    const calfMesh = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.056, 0.30, 8, 14)),
      pantsMat
    );
    calfMesh.position.y = -0.19;
    calfMesh.castShadow = true;
    knee.add(calfMesh);

    const shoe = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.044, 0.13, 6, 12)),
      shoeMat
    );
    shoe.rotation.z = Math.PI / 2;
    shoe.scale.set(0.75, 1.0, 0.98);
    shoe.position.set(0.05, -0.41, 0);
    shoe.castShadow = true;
    knee.add(shoe);

    const sole = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.045, 0.135, 6, 12)),
      soleMat
    );
    sole.rotation.z = Math.PI / 2;
    sole.scale.set(0.28, 1.0, 1.0);
    sole.position.set(0.05, -0.435, 0);
    knee.add(sole);

    return { thigh, knee };
  };

  const L = makeLeg(-0.105);
  const R = makeLeg(0.105);

  const makeArm = (z: number) => {
    const upper = new THREE.Group();
    upper.position.set(0, 0.44, z);
    torsoGroup.add(upper);

    const upperMesh = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.046, 0.21, 6, 12)),
      shirtMat
    );
    upperMesh.position.y = -0.13;
    upperMesh.castShadow = true;
    upper.add(upperMesh);

    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    upper.add(elbow);

    const foreMesh = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.036, 0.19, 6, 12)),
      skinMat
    );
    foreMesh.position.y = -0.12;
    foreMesh.castShadow = true;
    elbow.add(foreMesh);

    const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 10, 8)), skinMat);
    hand.position.y = -0.24;
    elbow.add(hand);

    return { upper, elbow };
  };

  const LA = makeArm(-0.22);
  const RA = makeArm(0.22);

  return {
    root,
    pelvis,
    torsoGroup,
    leftThigh: L.thigh,
    leftKnee: L.knee,
    rightThigh: R.thigh,
    rightKnee: R.knee,
    leftUpperArm: LA.upper,
    leftElbow: LA.elbow,
    rightUpperArm: RA.upper,
    rightElbow: RA.elbow,
    targetRing,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function buildObstacleMesh(
  obs: Obstacle,
  textures: ProceduralTextures
): { group: THREE.Group; dispose: () => void } {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };
  const group = new THREE.Group();
  group.position.set(obs.x, 0, obs.z);
  group.rotation.y = obs.rotationY;

  const sh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(obs.radius * 2.5, obs.radius * 2.5)),
    track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.42,
      })
    )
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.012;
  group.add(sh);

  if (obs.kind === 'cone') {
    const orange = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.48 }));
    const white = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }));
    const dark = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));

    const base = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.05, 0.42)), dark);
    base.position.y = 0.025;
    base.castShadow = true;
    group.add(base);

    const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.17, obs.height, 16)), orange);
    cone.position.y = obs.height / 2 + 0.03;
    cone.castShadow = true;
    group.add(cone);

    const stripe = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.085, 0.112, 0.11, 16)),
      white
    );
    stripe.position.y = obs.height * 0.56;
    group.add(stripe);
  } else if (obs.kind === 'bollard') {
    const steel = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.35 }));
    const black = track(new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.65, metalness: 0.4 }));
    const post = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.105, 0.115, obs.height, 16)),
      steel
    );
    post.position.y = obs.height / 2;
    post.castShadow = true;
    group.add(post);
    for (const yBand of [0.22, 0.56, 0.78]) {
      const band = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.112, 0.114, 0.09, 16)),
        black
      );
      band.position.y = yBand;
      group.add(band);
    }
  } else if (obs.kind === 'barrier') {
    const red = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }));
    const white = track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
    const dark = track(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.75 }));
    for (const s of [-0.42, 0.42]) {
      const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, obs.height * 0.9, 0.46)), dark);
      leg.position.set(s, obs.height * 0.45, 0);
      leg.castShadow = true;
      group.add(leg);
    }
    const board = new THREE.Mesh(track(new THREE.BoxGeometry(1.06, 0.24, 0.07)), white);
    board.position.y = obs.height * 0.72;
    board.castShadow = true;
    group.add(board);
    for (const sx of [-0.36, 0, 0.36]) {
      const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.245, 0.076)), red);
      stripe.position.set(sx, obs.height * 0.72, 0);
      group.add(stripe);
    }
  } else {
    const wood = track(new THREE.MeshStandardMaterial({ color: 0xa68158, roughness: 0.82 }));
    const trim = track(new THREE.MeshStandardMaterial({ color: 0x5c4329, roughness: 0.88 }));
    const box = new THREE.Mesh(
      track(new THREE.BoxGeometry(obs.radius * 1.6, obs.height, obs.radius * 1.6)),
      wood
    );
    box.position.y = obs.height / 2;
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
    const frameBottom = new THREE.Mesh(
      track(new THREE.BoxGeometry(obs.radius * 1.66, 0.06, obs.radius * 1.66)),
      trim
    );
    frameBottom.position.y = 0.03;
    group.add(frameBottom);
    const frameTop = new THREE.Mesh(
      track(new THREE.BoxGeometry(obs.radius * 1.66, 0.06, obs.radius * 1.66)),
      trim
    );
    frameTop.position.y = obs.height - 0.03;
    group.add(frameTop);
  }

  return {
    group,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
