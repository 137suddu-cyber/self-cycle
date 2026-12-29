export type SimMode = 'follow' | 'route' | 'locked' | 'estop';
export type ObstacleKind = 'cone' | 'bollard' | 'barrier' | 'crate';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Obstacle {
  id: string;
  x: number;
  z: number;
  vx: number; // optional crossing velocity (m/s)
  vz: number;
  radius: number;
  kind: ObstacleKind;
  height: number;
  age: number; // seconds since spawn (for smooth scale-in)
  lifetime: number; // max seconds before fading out
  fade: number; // 0..1 visibility multiplier
  rotationY: number;
}

export interface Waypoint {
  id: string;
  x: number;
  z: number;
  label: string;
}

export interface MaintenanceAlert {
  id: string;
  title: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
  timestamp: number;
  read: boolean;
}

export type SelfRightState = 'active' | 'laying' | 'lying' | 'deploying' | 'lifting' | 'catching';

/** Real physical parameters for a 22" Old Atlas Goldline Roadster + 2L Bottle Stealth Retrofit + Low-Triangle Battery */
export const ATLAS_PHYSICS = {
  // Masses & geometry (battery moved LOW inside main diamond triangle above bottom bracket!)
  bikeFrameMassKg: 18.2, // Classic heavy-gauge high-tensile steel Atlas frame + mudguards + carrier
  retrofitMassKg: 10.5, // Hub motor + 2x 2L steel bottle rotors + steering actuator + self-right arm + electronics
  batteryMassKg: 3.1, // Existing 36V 15Ah Li-ion pack mounted LOW in frame triangle (cuts τ_g ~23% vs rear rack!)
  totalMassKg: 31.8,
  comHeightM: 0.48, // Dropped from 0.56m -> 0.48m by lowering battery & IMU near bottom bracket
  wheelbaseM: 1.155, // Classic slack roadster wheelbase
  wheelRadiusM: 0.365, // 28" x 1-1/2" (ISO 635) Westwood tire outer radius
  frontWheelInertiaKgM2: 0.145,
  rearWheelInertiaKgM2: 0.24, // Higher due to direct-drive BLDC hub rotor
  rollInertiaKgM2: 7.1, // I_xx about tire ground contact line (lowered by central low battery!)
  gravity: 9.81,

  // Dual counter-rotating EN8 steel flywheel rotors disguised inside 2-LITER stainless-steel bottles (Ø114mm)!
  // Machined Ø104mm × 42mm hollow-hub EN8 steel rim (2.6 kg each) -> J = 0.0055 kg·m² per bottle
  // Total momentum L_max = 2 * 0.0055 * 1050 = 11.55 N·m·s (2.2x stronger than 750ml bottles!)
  flywheelInertiaEachKgM2: 0.0055,
  flywheelMaxOmegaRadS: 1050, // ~10,000 RPM max
  flywheelIdleOmegaRadS: 60, // ~570 RPM whisper-quiet stealth idle
  flywheelMaxTorqueEachNm: 12.5, // Peak transient torque burst per bottle actuator (±25 N·m total!)
  flywheelKvNmPerAmp: 0.44,
  flywheelResistanceOhm: 0.14,

  // Motorized rear side push-arm actuator (lifts Atlas from 68° lying angle up to 18° for 2L flywheel catch!)
  restLieAngleRad: 1.187, // ~68° realistic resting angle on bar-end rubber pad
  pushArmMaxTorqueNm: 195.0, // High-reduction worm/linear actuator beats mgh*sin(68°) ≈ 138 N·m cleanly
  catchHandOffAngleRad: 0.30, // ~17.2°: push-arm retracts & 2L flywheels catch dead-upright to 0.0°!

  // Dedicated steering actuator on quill stem / head tube (12V worm-gear DC + AS5600 encoder)
  steerMaxAngleRad: 0.61, // ±35° lock-to-lock
  steerMaxRateRadS: 2.8, // ~160°/s servo/worm limit
  steerMaxTorqueNm: 9.5, // Gearbox output torque limit
  steerInertiaKgM2: 0.11, // Fork + front wheel + handlebars about steer axis
  steerDamping: 1.15, // Tighter damping eliminates handlebar chatter

  // Rear direct-drive 28" BLDC hub motor (350W continuous, 36V nominal 10S pack)
  hubMaxTorqueNm: 28.0, // Peak phase torque
  hubMaxRegenTorqueNm: 18.0, // Controlled E-ABS regen torque (limits winding I²R heat)
  hubKtNmPerAmp: 1.05, // Slow-wind high-torque 28" bicycle hub motor
  hubKeVsPerRadS: 1.05,
  hubResistanceOhm: 0.11, // Realistic direct-drive copper phase resistance
  rollingResistanceCrr: 0.011,
  aeroDragCdA: 0.46, // Upright roadster profile
  airDensity: 1.14, // Hyderabad (~540m elevation, warm air)

  // Reused 36V 15Ah (10S) Li-ion battery pack
  packCapacityWh: 540,
  packInternalResOhm: 0.11,
  avionicsDrawW: 11.5, // ESP32-S3 + IMU + GPS + steering idle + ESP32-CAM stream
} as const;

export interface RiderInput {
  forward: number; // -1..+1
  turn: number; // -1 (left) .. +1 (right)
  jog: boolean;
}

export interface PhysicsTelemetry {
  gravityTorqueNm: number; // m*g*h*sin(phi) destabilizing torque
  flywheelTorqueNm: number; // -2*J_fw*alpha_fw restoring torque from twin bottles
  centrifugalTorqueNm: number; // m*(v^2/L)*h*tan(delta) turn-in/counter-steer torque
  gyroWheelTorqueNm: number; // Wheel precession coupling torque
  steerDampingTorqueNm: number; // Net roll torque sum
  netRollTorqueNm: number;

  flywheelRpmLeft: number; // signed RPM (+ forward)
  flywheelRpmRight: number; // signed RPM (- counter-rotating)
  flywheelSatPct: number; // 0..100% of max RPM
  flywheelMomentumNms: number; // Total stored spin momentum magnitude
  flywheelCurrentA: number;
  flywheelPowerW: number;

  steerTargetDeg: number;
  steerActualDeg: number;
  steerRateDegS: number;
  steerTorqueNm: number;
  steerPowerW: number;

  hubTorqueNm: number; // + drive, - regen brake
  hubBackEmfV: number;
  hubCurrentA: number;
  busOpenCircuitV: number;
  busTerminalV: number; // V_oc - I*R_int sag under load
  busCurrentA: number;
  fallen: boolean; // True if unrecoverable roll (> 42°) e.g., E-stop or huge shove
  selfRightState: SelfRightState;
  pushArmDeploy: number; // 0 = stowed flush under chainstay, 1 = extended against ground
  pushArmTorqueNm: number; // real actuator torque lifting the 31.8kg Atlas from 68°
}

export interface BikeState {
  x: number;
  z: number;
  heading: number; // radians, 0 = +X, PI/2 = +Z
  speed: number; // m/s
  steerAngle: number; // radians (+ left / - right)
  steerRate: number; // rad/s
  rollAngle: number; // radians (+ leans right/positive world tilt)
  rollRate: number; // rad/s
  wheelRotation: number; // radians
  crankAngle: number; // visual pedal/crank rotation
  leftFlywheelOmega: number; // rad/s (signed, spins + in upright/left balance)
  rightFlywheelOmega: number; // rad/s (signed, counter-rotates opposite to left)
  leftFlywheelAngle: number; // radians (visual)
  rightFlywheelAngle: number; // radians (visual)
  flywheelOmega: number; // magnitude rad/s for OLED / legacy checks
  batteryPct: number; // 0..100
  batteryVoltage: number; // terminal V under load
  motorWatts: number; // >= 0 draw
  regenWatts: number; // >= 0 recovered braking power
  regenTotalWh: number; // cumulative Wh recovered
  balanceTorqueNm: number; // total twin-bottle torque applied to frame
  steerTorqueNm: number;
  distToRider: number; // m
  avoidanceActive: boolean;
  nearestObstacleDist: number; // m
  odometerM: number; // m
  eStopActive: boolean;
  locked: boolean;
  theftAlarm: boolean;
  geofenceCenter: Vec2;
  geofenceRadiusM: number;
  mode: SimMode;
  bottleReveal: boolean;
  targetDistanceM: number; // 1.5..8m
  brakePadHealthPct: number;
  tirePressurePsi: number;
  cmgBearingHealthPct: number;
  cellDeltaMv: number;
  simTimeSec: number;
  headingToTargetDeg: number;
  physics: PhysicsTelemetry;
}

export interface RiderState {
  x: number;
  z: number;
  heading: number;
  speed: number;
  walkPhase: number;
  paused: boolean;
  autoMode: boolean; // true = gentle wander; false = user owns WASD/Arrows/pad
  wanderSeed: number;
}

export interface SimWorld {
  bike: BikeState;
  rider: RiderState;
  obstacles: Obstacle[];
  waypoints: Waypoint[];
  activeWaypointIdx: number;
  dynamicObstaclesEnabled: boolean;
  obstacleSpawnCooldown: number;
  obstacleSeq: number;
}

export interface StepInput {
  dt: number;
  disturbanceTorqueNs?: number; // real angular impulse N·m·s lateral shove (converted via / I_xx)
  disturbanceImpulse?: number; // backwards-compat rad/s convenience
  tamperPush?: { dx: number; dz: number };
  riderInput?: RiderInput;
}

// Reference GPS anchor (Hyderabad) used for live GNSS lat/lng telemetry readout on infinite plane
const GPS_ORIGIN_LAT = 17.4239;
const GPS_ORIGIN_LNG = 78.4738;
const METERS_PER_DEG_LAT = 111320;
const METERS_PER_DEG_LNG = 111320 * Math.cos((GPS_ORIGIN_LAT * Math.PI) / 180);

export function localToGps(x: number, z: number): { lat: number; lng: number } {
  return {
    lat: GPS_ORIGIN_LAT - z / METERS_PER_DEG_LAT,
    lng: GPS_ORIGIN_LNG + x / METERS_PER_DEG_LNG,
  };
}

export function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/** Deterministic PRNG helper for repeatable obstacle spawning */
function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createObstacleAhead(
  world: SimWorld,
  opts?: { dist?: number; lateralOffset?: number; kind?: ObstacleKind; crossing?: boolean }
): Obstacle {
  world.obstacleSeq += 1;
  const seq = world.obstacleSeq;
  const r1 = seededRand(seq * 1.37 + world.bike.simTimeSec * 0.1);
  const r2 = seededRand(seq * 2.91 + 11);
  const r3 = seededRand(seq * 4.13 + 29);

  const kinds: ObstacleKind[] = ['cone', 'bollard', 'barrier', 'crate'];
  const kind = opts?.kind ?? kinds[Math.floor(r1 * kinds.length)];

  const refHeading = world.rider.heading;
  const refX = world.rider.x;
  const refZ = world.rider.z;
  const dist = opts?.dist ?? 11 + r2 * 14;
  const lat = opts?.lateralOffset ?? (r3 - 0.5) * 11;

  const cosH = Math.cos(refHeading);
  const sinH = Math.sin(refHeading);
  const rx = -sinH;
  const rz = cosH;

  const x = refX + cosH * dist + rx * lat;
  const z = refZ + sinH * dist + rz * lat;

  let vx = 0;
  let vz = 0;
  if (opts?.crossing ?? r2 > 0.72) {
    // Slow crossing hazard (e.g. rolling cart/cone drift across grid)
    const dir = r3 > 0.5 ? 1 : -1;
    const speed = 0.45 + r1 * 0.55;
    vx = rx * dir * speed;
    vz = rz * dir * speed;
  }

  const radius = kind === 'barrier' ? 0.62 : kind === 'crate' ? 0.48 : kind === 'bollard' ? 0.34 : 0.32;
  const height = kind === 'barrier' ? 0.88 : kind === 'crate' ? 0.62 : kind === 'bollard' ? 0.90 : 0.74;

  return {
    id: `obs-${seq}`,
    x,
    z,
    vx,
    vz,
    radius,
    kind,
    height,
    age: 0,
    lifetime: 28 + r3 * 18,
    fade: 0,
    rotationY: r2 * Math.PI * 2,
  };
}

export function createInitialObstacles(): Obstacle[] {
  return [
    { id: 'obs-init-1', x: 7.5, z: 1.45, vx: 0, vz: 0, radius: 0.32, kind: 'cone', height: 0.74, age: 1, lifetime: 36, fade: 1, rotationY: 0.2 },
    { id: 'obs-init-2', x: 13.0, z: -1.65, vx: 0, vz: 0, radius: 0.34, kind: 'bollard', height: 0.90, age: 1, lifetime: 40, fade: 1, rotationY: 0 },
    { id: 'obs-init-3', x: 18.5, z: 1.85, vx: 0, vz: -0.45, radius: 0.62, kind: 'barrier', height: 0.88, age: 1, lifetime: 42, fade: 1, rotationY: 1.4 },
    { id: 'obs-init-4', x: 24.0, z: -0.6, vx: 0, vz: 0, radius: 0.48, kind: 'crate', height: 0.62, age: 1, lifetime: 44, fade: 1, rotationY: 0.6 },
    { id: 'obs-init-5', x: 11.2, z: 5.0, vx: 0, vz: 0, radius: 0.32, kind: 'cone', height: 0.74, age: 1, lifetime: 38, fade: 1, rotationY: 0 },
    { id: 'obs-init-6', x: 15.8, z: -5.2, vx: 0, vz: 0, radius: 0.34, kind: 'bollard', height: 0.90, age: 1, lifetime: 38, fade: 1, rotationY: 0 },
  ];
}

export function computeBatteryVoltage(pct: number): number {
  const clamped = clamp(pct, 0, 100);
  // 10S Li-ion pack (36V nominal): 30.0V empty to 42.0V full (nonlinear gentle knee)
  const f = clamped / 100;
  return 30.0 + 12.0 * (0.25 * Math.sqrt(f) + 0.75 * f);
}

function emptyTelemetry(): PhysicsTelemetry {
  return {
    gravityTorqueNm: 0,
    flywheelTorqueNm: 0,
    centrifugalTorqueNm: 0,
    gyroWheelTorqueNm: 0,
    steerDampingTorqueNm: 0,
    netRollTorqueNm: 0,
    flywheelRpmLeft: 760,
    flywheelRpmRight: -760,
    flywheelSatPct: 8.7,
    flywheelMomentumNms: 0.18,
    flywheelCurrentA: 0,
    flywheelPowerW: 0,
    steerTargetDeg: 0,
    steerActualDeg: 0,
    steerRateDegS: 0,
    steerTorqueNm: 0,
    steerPowerW: 0,
    hubTorqueNm: 0,
    hubBackEmfV: 0,
    hubCurrentA: 0,
    busOpenCircuitV: 40.4,
    busTerminalV: 40.2,
    busCurrentA: 0.3,
    fallen: false,
    selfRightState: 'active',
    pushArmDeploy: 0,
    pushArmTorqueNm: 0,
  };
}

export function createInitialWorld(): SimWorld {
  const riderStartX = 3.8;
  const riderStartZ = 0;
  const bikeStartX = 0;
  const bikeStartZ = 0;

  return {
    obstacles: createInitialObstacles(),
    waypoints: [],
    activeWaypointIdx: 0,
    dynamicObstaclesEnabled: true,
    obstacleSpawnCooldown: 1.8,
    obstacleSeq: 10,
    rider: {
      x: riderStartX,
      z: riderStartZ,
      heading: 0,
      speed: 1.65,
      walkPhase: 0,
      paused: false,
      autoMode: true,
      wanderSeed: 0,
    },
    bike: {
      x: bikeStartX,
      z: bikeStartZ,
      heading: 0,
      speed: 1.6,
      steerAngle: 0,
      steerRate: 0,
      rollAngle: 0.015,
      rollRate: 0,
      wheelRotation: 0,
      crankAngle: 0,
      leftFlywheelOmega: ATLAS_PHYSICS.flywheelIdleOmegaRadS,
      rightFlywheelOmega: -ATLAS_PHYSICS.flywheelIdleOmegaRadS,
      leftFlywheelAngle: 0,
      rightFlywheelAngle: 0,
      flywheelOmega: ATLAS_PHYSICS.flywheelIdleOmegaRadS,
      batteryPct: 86.4,
      batteryVoltage: computeBatteryVoltage(86.4),
      motorWatts: 38,
      regenWatts: 0,
      regenTotalWh: 11.4,
      balanceTorqueNm: 0,
      steerTorqueNm: 0,
      distToRider: riderStartX - bikeStartX,
      avoidanceActive: false,
      nearestObstacleDist: 7.5,
      odometerM: 0,
      eStopActive: false,
      locked: false,
      theftAlarm: false,
      geofenceCenter: { x: 0, z: 0 },
      geofenceRadiusM: 14,
      mode: 'follow',
      bottleReveal: false,
      targetDistanceM: 3.5,
      brakePadHealthPct: 92,
      tirePressurePsi: 58.2,
      cmgBearingHealthPct: 96,
      cellDeltaMv: 11,
      simTimeSec: 0,
      headingToTargetDeg: 0,
      physics: emptyTelemetry(),
    },
  };
}

/** Upright reset after fall or E-stop recovery */
export function uprightBike(world: SimWorld): void {
  const b = world.bike;
  b.rollAngle = 0;
  b.rollRate = 0;
  b.steerAngle = 0;
  b.steerRate = 0;
  b.leftFlywheelOmega = ATLAS_PHYSICS.flywheelIdleOmegaRadS;
  b.rightFlywheelOmega = -ATLAS_PHYSICS.flywheelIdleOmegaRadS;
  b.flywheelOmega = ATLAS_PHYSICS.flywheelIdleOmegaRadS;
  b.physics.fallen = false;
  b.physics.selfRightState = 'active';
  b.physics.pushArmDeploy = 0;
  b.physics.pushArmTorqueNm = 0;
}

/** Command the Old Atlas to smoothly lay down on its side (68° bar-end rest) */
export function layDownBike(world: SimWorld): void {
  const b = world.bike;
  if (b.physics.selfRightState === 'lying' || b.physics.selfRightState === 'laying') return;
  b.eStopActive = false;
  b.physics.fallen = false;
  b.physics.selfRightState = 'laying';
  b.physics.pushArmTorqueNm = 0;
}

/** Command the Old Atlas to stand up straight ALL BY ITSELF via motorized push-arm + 2L flywheel catch */
export function standUpBike(world: SimWorld): void {
  const b = world.bike;
  if (b.physics.selfRightState === 'active') {
    if (b.physics.fallen || Math.abs(b.rollAngle) > 0.35) {
      b.eStopActive = false;
      b.physics.fallen = false;
      b.physics.selfRightState = 'deploying';
    }
    return;
  }
  b.eStopActive = false;
  b.physics.fallen = false;
  // Ensure roll sign is non-zero if deploying from ground
  if (Math.abs(b.rollAngle) < 0.25) {
    b.physics.selfRightState = 'active';
    b.physics.pushArmDeploy = 0;
    return;
  }
  b.physics.selfRightState = 'deploying';
}

export function stepSimulation(world: SimWorld, input: StepInput): void {
  // Run fixed micro-substeps internally for stiff inverted-pendulum + flywheel numerical stability
  const totalDt = clamp(input.dt, 0.001, 0.05);
  const substeps = Math.max(1, Math.ceil(totalDt / 0.008));
  const dt = totalDt / substeps;

  for (let s = 0; s < substeps; s++) {
    stepPhysicsSubstep(
      world,
      dt,
      s === 0 ? input.disturbanceTorqueNs : undefined,
      s === 0 ? input.disturbanceImpulse : undefined,
      s === 0 ? input.tamperPush : undefined,
      input.riderInput
    );
  }
}

function stepPhysicsSubstep(
  world: SimWorld,
  dt: number,
  disturbanceTorqueNs?: number,
  disturbanceImpulse?: number,
  tamperPush?: { dx: number; dz: number },
  riderInput?: RiderInput
): void {
  const P = ATLAS_PHYSICS;
  const { bike, rider, obstacles } = world;
  bike.simTimeSec += dt;

  // 1. Update Rider (Manual WASD/Arrow/Pad OR Gentle Auto-Wander on infinite grid)
  const hasManualInput =
    riderInput && (Math.abs(riderInput.forward) > 0.01 || Math.abs(riderInput.turn) > 0.01);

  if (hasManualInput) {
    rider.autoMode = false;
    rider.paused = false;
  }

  if (!rider.paused) {
    if (!rider.autoMode && riderInput) {
      const targetWalkSpeed = riderInput.jog ? 3.25 : 1.75;
      const desiredSpd = riderInput.forward * targetWalkSpeed;
      rider.speed += (desiredSpd - rider.speed) * Math.min(1, dt * 10);
      const turnRate = 1.95 * riderInput.turn;
      rider.heading = normalizeAngle(rider.heading + turnRate * dt);
    } else if (rider.autoMode) {
      // Gentle meandering curve across the infinite grid (never loops into a tight park circle)
      rider.wanderSeed += dt;
      const gentleCurvature =
        Math.sin(rider.wanderSeed * 0.22) * 0.16 + Math.cos(rider.wanderSeed * 0.09) * 0.09;
      rider.heading = normalizeAngle(rider.heading + gentleCurvature * dt);
      const targetSpd = 1.65;
      rider.speed += (targetSpd - rider.speed) * Math.min(1, dt * 4);
    } else {
      // Manual mode with no keys held -> smooth stop
      rider.speed *= Math.max(0, 1 - dt * 10);
      if (Math.abs(rider.speed) < 0.03) rider.speed = 0;
    }

    rider.x += Math.cos(rider.heading) * rider.speed * dt;
    rider.z += Math.sin(rider.heading) * rider.speed * dt;
    rider.walkPhase += dt * Math.abs(rider.speed) * 3.8;
  } else {
    rider.speed = 0;
  }

  // 2. Dynamic obstacles coming & going around the moving rider on the infinite grid
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    obs.age += dt;
    obs.x += obs.vx * dt;
    obs.z += obs.vz * dt;

    // Fade in during first 0.7s, fade out near end of lifetime or far behind
    const distFromBike = Math.hypot(obs.x - bike.x, obs.z - bike.z);
    const remaining = obs.lifetime - obs.age;
    if (obs.age < 0.7) {
      obs.fade = clamp(obs.age / 0.7, 0, 1);
    } else if (remaining < 1.2) {
      obs.fade = clamp(remaining / 1.2, 0, 1);
    } else if (distFromBike > 28) {
      obs.fade = clamp((34 - distFromBike) / 6, 0, 1);
    } else {
      obs.fade = 1;
    }

    if (obs.age >= obs.lifetime || distFromBike > 35) {
      obstacles.splice(i, 1);
    }
  }

  if (world.dynamicObstaclesEnabled) {
    world.obstacleSpawnCooldown -= dt;
    const maxObstacles = 10;
    if (world.obstacleSpawnCooldown <= 0 && obstacles.length < maxObstacles) {
      world.obstacleSpawnCooldown = 1.6 + seededRand(world.obstacleSeq * 0.73 + bike.simTimeSec) * 1.9;
      const cand = createObstacleAhead(world);
      // Avoid spawning right on top of rider or bike
      const dRider = Math.hypot(cand.x - rider.x, cand.z - rider.z);
      const dBike = Math.hypot(cand.x - bike.x, cand.z - bike.z);
      if (dRider > 2.2 && dBike > 4.0) {
        obstacles.push(cand);
      }
    }
  }

  // 3. Apply simulated thief drag if provided
  if (tamperPush) {
    bike.x += tamperPush.dx;
    bike.z += tamperPush.dz;
  }

  // 4. Geofence alarm evaluation
  if (bike.locked) {
    const drift = Math.hypot(bike.x - bike.geofenceCenter.x, bike.z - bike.geofenceCenter.z);
    if (
      drift > bike.geofenceRadiusM ||
      (tamperPush && Math.hypot(tamperPush.dx, tamperPush.dz) > 0.05)
    ) {
      bike.theftAlarm = true;
    }
  } else {
    bike.theftAlarm = false;
  }

  // 5. Mode arbitration
  const srState = bike.physics.selfRightState;
  const inSelfRightManeuver = srState !== 'active';

  if (bike.eStopActive) {
    bike.mode = 'estop';
  } else if (bike.locked) {
    bike.mode = 'locked';
  } else if (world.waypoints.length > 0 && world.activeWaypointIdx < world.waypoints.length) {
    bike.mode = 'route';
  } else {
    bike.mode = 'follow';
  }

  // 6. Guidance / Path Planning (Rider Follow OR Waypoints + Potential-Field Obstacle Avoidance)
  const rdx = rider.x - bike.x;
  const rdz = rider.z - bike.z;
  bike.distToRider = Math.hypot(rdx, rdz);

  let desiredSpeed = 0;
  let desiredHeading = bike.heading;
  let avoidanceActive = false;
  let nearestObsDist = 99;

  if (bike.mode === 'estop' || bike.mode === 'locked' || inSelfRightManeuver) {
    desiredSpeed = 0;
  } else {
    let targetX = rider.x;
    let targetZ = rider.z;
    let isWaypoint = false;

    if (bike.mode === 'route') {
      const wp = world.waypoints[world.activeWaypointIdx];
      if (wp) {
        targetX = wp.x;
        targetZ = wp.z;
        isWaypoint = true;
        if (Math.hypot(targetX - bike.x, targetZ - bike.z) < 1.15) {
          if (world.activeWaypointIdx < world.waypoints.length - 1) {
            world.activeWaypointIdx += 1;
          } else {
            world.waypoints = [];
            world.activeWaypointIdx = 0;
            bike.mode = 'follow';
          }
        }
      }
    }

    const toTargetX = targetX - bike.x;
    const toTargetZ = targetZ - bike.z;
    const distToTarget = Math.hypot(toTargetX, toTargetZ);
    const goalDirX = distToTarget > 0.001 ? toTargetX / distToTarget : Math.cos(bike.heading);
    const goalDirZ = distToTarget > 0.001 ? toTargetZ / distToTarget : Math.sin(bike.heading);

    let steerVecX = goalDirX;
    let steerVecZ = goalDirZ;

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.fade < 0.25) continue;
      const ox = bike.x - obs.x;
      const oz = bike.z - obs.z;
      const dCenter = Math.hypot(ox, oz);
      const clearance = dCenter - obs.radius;
      if (clearance < nearestObsDist) nearestObsDist = clearance;

      const influenceRange = 3.6;
      if (dCenter < obs.radius + influenceRange && dCenter > 0.01) {
        const toObsX = -ox / dCenter;
        const toObsZ = -oz / dCenter;
        const dotFwd = toObsX * Math.cos(bike.heading) + toObsZ * Math.sin(bike.heading);
        if (dotFwd > 0.05 || clearance < 0.85) {
          const proximity = clamp(1 - clearance / influenceRange, 0, 1);
          const pushWeight = proximity * proximity * 2.1;
          const nx = ox / dCenter;
          const nz = oz / dCenter;
          // Deterministic side choice based on cross product with goal direction (avoids frame-to-frame flip)
          const cross = goalDirX * toObsZ - goalDirZ * toObsX;
          const sign = cross >= 0 ? -1 : 1;
          const tx = -goalDirZ * sign;
          const tz = goalDirX * sign;

          steerVecX += (nx * 0.45 + tx * 1.15) * pushWeight;
          steerVecZ += (nz * 0.45 + tz * 1.15) * pushWeight;
          if (proximity > 0.16) avoidanceActive = true;
        }
      }
    }

    desiredHeading = Math.atan2(steerVecZ, steerVecX);

    if (isWaypoint) {
      desiredSpeed = clamp(distToTarget * 1.15, 0.45, 4.4);
      if (avoidanceActive) desiredSpeed = Math.min(desiredSpeed, 2.7);
    } else {
      const distErr = distToTarget - bike.targetDistanceM;
      const feedForward = rider.paused ? 0 : Math.max(0, rider.speed);
      if (distErr < -0.65) {
        desiredSpeed = 0;
      } else {
        desiredSpeed = clamp(feedForward + distErr * 1.15, 0, 4.8);
      }
      if (avoidanceActive && nearestObsDist < 1.4) {
        desiredSpeed = Math.min(desiredSpeed, 2.3);
      }
    }
  }

  bike.avoidanceActive = avoidanceActive;
  bike.nearestObstacleDist = nearestObsDist;

  // 7. TRUE RIGID-BODY LONGITUDINAL & HUB MOTOR PHYSICS
  const vOc = computeBatteryVoltage(bike.batteryPct);
  const wheelOmega = bike.speed / P.wheelRadiusM;
  const hubBackEmfV = P.hubKeVsPerRadS * wheelOmega;
  const maxHubCurrent = (vOc - hubBackEmfV) / P.hubResistanceOhm;
  const maxDriveTorque = clamp(maxHubCurrent * P.hubKtNmPerAmp, 0, P.hubMaxTorqueNm);

  let hubTorqueCmdNm = 0;
  if (bike.mode === 'estop') {
    hubTorqueCmdNm = bike.speed > 0.08 ? -P.hubMaxRegenTorqueNm : 0;
  } else if (bike.mode === 'locked') {
    hubTorqueCmdNm = bike.speed > 0.05 ? -P.hubMaxRegenTorqueNm : 0;
  } else {
    const speedErr = desiredSpeed - bike.speed;
    hubTorqueCmdNm = clamp(speedErr * 16.5, -P.hubMaxRegenTorqueNm, P.hubMaxTorqueNm);
  }

  const hubTorqueNm = clamp(hubTorqueCmdNm, -P.hubMaxRegenTorqueNm, maxDriveTorque);
  const hubCurrentA = hubTorqueNm / P.hubKtNmPerAmp;
  const driveForceN = hubTorqueNm / P.wheelRadiusM;
  const rollingResistN = bike.speed > 0.02 ? P.rollingResistanceCrr * P.totalMassKg * P.gravity : 0;
  const aeroDragN = 0.5 * P.airDensity * P.aeroDragCdA * bike.speed * bike.speed;
  const netForceN = driveForceN - rollingResistN - aeroDragN;
  const accel = netForceN / P.totalMassKg;

  bike.speed = Math.max(0, bike.speed + accel * dt);
  if (bike.speed < 0.02 && hubTorqueCmdNm <= 0) bike.speed = 0;

  // Real hub electrical power: P_elec = V_bemf * I + I^2 * R
  const hubMechanicalW = hubTorqueNm * wheelOmega;
  const hubCopperLossW = hubCurrentA * hubCurrentA * P.hubResistanceOhm;
  let hubElecW = 0; // + draw, - regen
  if (hubTorqueNm >= 0) {
    hubElecW = Math.max(0, hubMechanicalW) + hubCopperLossW;
  } else if (bike.speed > 0.15) {
    // E-ABS regenerative braking recovered power minus winding I^2R loss
    hubElecW = Math.min(0, hubMechanicalW * 0.78 + hubCopperLossW * 0.5);
  }

  // 8. COUPLED WHIPPLE-LIKE STEERING & BALANCE CONTROLLER
  // Remember: positive steer (+δ) turns LEFT in heading (world +Z vs +X: +yaw = turning right/left depends on sign)
  // Let's keep our scene convention:
  // heading 0 = +X, heading +PI/2 = +Z.
  // bike.root.rotation.y = -b.heading (Three.js right-handed Y-up maps +X to +cos, -Z to +sin)
  // steerGroup.rotation.y = b.steerAngle (+ turns front wheel CCW = LEFT in XZ, i.e., decreases heading!)
  // So yawRate = -(v / L) * tan(steerAngle) -> let's stay consistent with previous visual sign:
  const headingErr = normalizeAngle(desiredHeading - bike.heading);
  bike.headingToTargetDeg = (headingErr * 180) / Math.PI;

  // Steering equilibrium lean angle during cornering: tan(phi_eq) = (v^2 / (g*L)) * tan(delta)
  // Notice! If the bike leans right (+rollAngle), steering RIGHT puts wheels under CoM to catch the fall!
  // Apply external disturbance (real angular impulse N·m·s -> ΔrollRate = impulse / I_xx)
  if (disturbanceTorqueNs) {
    bike.rollRate += disturbanceTorqueNs / P.rollInertiaKgM2;
  }
  if (disturbanceImpulse) {
    bike.rollRate += disturbanceImpulse;
  }

  const activeBalance = !bike.eStopActive && !bike.locked && !bike.physics.fallen && srState === 'active';
  const lieAngle = P.restLieAngleRad; // ~68° realistic resting side lean on bar-end pad

  // Steering equilibrium lean angle during cornering: tan(phi_eq) = (v^2 / (g*L)) * tan(delta_nav)
  const speedRatio = clamp(bike.speed / 1.8, 0, 1);
  const vSq = Math.max(0.8, bike.speed * bike.speed);
  const maxLatSteer = Math.atan((1.75 * P.wheelbaseM) / vSq);
  const maxNavSteer = Math.min(0.38, maxLatSteer);
  const closeFade = bike.mode === 'follow' ? clamp((bike.distToRider - 1.3) / 1.4, 0, 1) : 1;
  const rollSafetyYield = clamp(1 - (Math.abs(bike.rollAngle) - 0.16) / 0.14, 0, 1);
  const navSteerFF =
    bike.mode === 'estop' || bike.mode === 'locked' || inSelfRightManeuver
      ? 0
      : clamp(headingErr * 0.72, -maxNavSteer, maxNavSteer) * closeFade * rollSafetyYield;

  const rawNavLean = activeBalance
    ? clamp(
        Math.atan(((bike.speed * bike.speed) / (P.gravity * P.wheelbaseM)) * Math.tan(navSteerFF)),
        -0.22,
        0.22
      )
    : 0;
  const navLeanTarget = clamp(rawNavLean, bike.rollAngle - 0.12, bike.rollAngle + 0.12);
  const targetRoll = activeBalance ? navLeanTarget : 0;

  const rollErr = bike.rollAngle - targetRoll;

  // Dedicated Steering Actuator Control (Whipple counter-steer + balance assist):
  const steerAssistSpeedGain = clamp(bike.speed / 1.0, 0, 1);
  const balanceSteerAssist = activeBalance
    ? clamp((rollErr * 4.2 + bike.rollRate * 0.78) * steerAssistSpeedGain, -0.58, 0.58)
    : 0;
  const steerTargetRad =
    bike.mode === 'estop' || bike.mode === 'locked' || inSelfRightManeuver
      ? 0
      : clamp(navSteerFF + balanceSteerAssist, -P.steerMaxAngleRad, P.steerMaxAngleRad);

  // Torque- & rate-limited steering servo/worm-gear motor physics
  const steerErr = steerTargetRad - bike.steerAngle;
  const rawSteerTorque = steerErr * 34.0 - bike.steerRate * 5.2;
  const steerTorqueNm = clamp(rawSteerTorque, -P.steerMaxTorqueNm, P.steerMaxTorqueNm);
  const steerAccel = (steerTorqueNm - bike.steerRate * P.steerDamping) / P.steerInertiaKgM2;
  bike.steerRate = clamp(bike.steerRate + steerAccel * dt, -P.steerMaxRateRadS, P.steerMaxRateRadS);
  bike.steerAngle = clamp(bike.steerAngle + bike.steerRate * dt, -P.steerMaxAngleRad, P.steerMaxAngleRad);
  if (Math.abs(bike.steerAngle) >= P.steerMaxAngleRad - 0.001) {
    bike.steerRate *= 0.2;
  }
  bike.steerTorqueNm = steerTorqueNm;
  const steerPowerW = Math.abs(steerTorqueNm * bike.steerRate) * 1.45 + (activeBalance ? 1.8 : 0);

  // Planar bicycle kinematics
  const yawRate = bike.speed > 0.04 ? (bike.speed / P.wheelbaseM) * Math.tan(bike.steerAngle) : 0;
  bike.heading = normalizeAngle(bike.heading + yawRate * dt);
  const stepDist = bike.speed * dt;
  bike.x += Math.cos(bike.heading) * stepDist;
  bike.z += Math.sin(bike.heading) * stepDist;
  bike.odometerM += stepDist;
  bike.wheelRotation += stepDist / P.wheelRadiusM;
  bike.crankAngle += (stepDist / P.wheelRadiusM) * 0.42;

  // Soft collision separation against obstacles
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.fade < 0.3) continue;
    const ox = bike.x - obs.x;
    const oz = bike.z - obs.z;
    const d = Math.hypot(ox, oz);
    const minSep = obs.radius + 0.36;
    if (d < minSep && d > 1e-5) {
      bike.x = obs.x + (ox / d) * minSep;
      bike.z = obs.z + (oz / d) * minSep;
    }
  }

  // 9. REAL RIGID-BODY ROLL EQUATION:
  // I_xx * φ̈ = τ_gravity + τ_centrifugal + τ_gyro_wheels + τ_flywheels + τ_push_arm - c * φ̇
  const gravityTorqueNm = P.totalMassKg * P.gravity * P.comHeightM * Math.sin(bike.rollAngle);
  const centrifugalTorqueNm =
    -P.totalMassKg * ((bike.speed * bike.speed) / P.wheelbaseM) * P.comHeightM * Math.tan(bike.steerAngle);
  const gyroWheelTorqueNm =
    -((P.frontWheelInertiaKgM2 + P.rearWheelInertiaKgM2) * wheelOmega * yawRate) * 0.45;
  const airRollDampingNm = -2.2 * bike.rollRate;

  const fwAvgAbs = (Math.abs(bike.leftFlywheelOmega) + Math.abs(bike.rightFlywheelOmega)) * 0.5;
  const fwMeanError = bike.leftFlywheelOmega - P.flywheelIdleOmegaRadS;

  // Motorized side push-arm self-righting state machine
  let pushArmDeploy = bike.physics.pushArmDeploy;
  let pushArmTorqueNm = 0;
  let pushArmPowerW = 0;
  let nextSrState: SelfRightState = srState;

  let fwTorqueEachNm = 0;
  const vAvail = Math.max(24, vOc);
  const maxMotorTorque = clamp(
    ((vAvail - Math.abs(bike.leftFlywheelOmega) * 0.019) / P.flywheelResistanceOhm) * P.flywheelKvNmPerAmp,
    0.4,
    P.flywheelMaxTorqueEachNm
  );

  if (srState === 'laying') {
    // Gently let bike tilt down onto its left side (+roll) bar-end bumper under controlled damping
    const targetSide = bike.rollAngle < -0.05 ? -lieAngle : lieAngle;
    const laySign = Math.sign(targetSide || 1);
    const remaining = Math.abs(targetSide - bike.rollAngle);
    const targetRate = laySign * clamp(remaining * 1.4, 0.25, 0.95);
    pushArmTorqueNm = clamp(-gravityTorqueNm * 0.82 + (targetRate - bike.rollRate) * 28.0, -P.pushArmMaxTorqueNm, P.pushArmMaxTorqueNm);
    pushArmDeploy = clamp(Math.abs(bike.rollAngle) / lieAngle, 0, 1);
    pushArmPowerW = 14;
    fwTorqueEachNm = clamp(-fwMeanError * 0.015, -0.5, 0.5);
    if (remaining < 0.03) {
      bike.rollAngle = targetSide;
      bike.rollRate = 0;
      nextSrState = 'lying';
      pushArmTorqueNm = 0;
    }
  } else if (srState === 'lying') {
    // Resting peacefully on bar-end pad; twin 2L flywheels spun down to quiet zero/idle
    pushArmDeploy = 0;
    pushArmTorqueNm = 0;
    bike.rollRate = 0;
    fwTorqueEachNm = clamp(-bike.leftFlywheelOmega * 0.015, -0.35, 0.35);
  } else if (srState === 'deploying') {
    // Unfold motorized push-arm to ground & pre-spin twin 2L rotors to ~1,800 RPM for the catch!
    pushArmDeploy = Math.min(1, pushArmDeploy + dt * 2.2);
    const preSpinTarget = Math.sign(bike.rollAngle || 1) * 190;
    fwTorqueEachNm = clamp((preSpinTarget - bike.leftFlywheelOmega) * 0.04, -3.5, 3.5);
    pushArmPowerW = 28;
    bike.rollRate = 0;
    if (pushArmDeploy >= 1) {
      nextSrState = 'lifting';
    }
  } else if (srState === 'lifting') {
    // Real worm/linear push-arm actuator lifts the 31.8kg Atlas from 68° -> 17.2°!
    const sideSign = Math.sign(bike.rollAngle || 1);
    const targetLiftRate = -sideSign * 0.92; // smooth dignified 1.0s rise
    const liftTorqueReq = -gravityTorqueNm + (targetLiftRate - bike.rollRate) * 42.0;
    pushArmTorqueNm = clamp(liftTorqueReq, -P.pushArmMaxTorqueNm, P.pushArmMaxTorqueNm);
    pushArmDeploy = clamp(Math.abs(bike.rollAngle) / lieAngle, 0.15, 1);
    pushArmPowerW = Math.abs(pushArmTorqueNm * bike.rollRate) * 1.6 + 22;
    const preSpinTarget = sideSign * 190;
    fwTorqueEachNm = clamp((preSpinTarget - bike.leftFlywheelOmega) * 0.04, -3.0, 3.0);
    if (Math.abs(bike.rollAngle) <= P.catchHandOffAngleRad) {
      nextSrState = 'catching';
    }
  } else if (srState === 'catching') {
    // Push-arm snaps flush back under chainstay while twin 2L flywheels nail 0.0° upright!
    pushArmDeploy = Math.max(0, pushArmDeploy - dt * 3.8);
    pushArmTorqueNm = 0;
    // Exact Routh-Hurwitz 3-state LQR catch (zero overshoot, zero wobble!)
    const desiredTotalFwTorque = -(360 * bike.rollAngle + 88 * bike.rollRate + 0.026 * fwMeanError);
    fwTorqueEachNm = clamp(-desiredTotalFwTorque * 0.5, -maxMotorTorque, maxMotorTorque);
    if (pushArmDeploy <= 0.02 && Math.abs(bike.rollAngle) < 0.03 && Math.abs(bike.rollRate) < 0.12) {
      nextSrState = 'active';
      pushArmDeploy = 0;
    }
  } else if (activeBalance) {
    // EXACT ROUTH-HURWITZ 3-STATE LQR AT STANDSTILL (K1 > mgh, K2 > 0, K3 > 0) -> 0.000° WOBBLE!
    // When moving fast (speedRatio -> 1), centrifugal steer-to-balance cancels gravity torque
    // naturally, so we smoothly hand off momentum desaturation to the steering actuator!
    const standWeight = clamp(1.0 - speedRatio * 1.15, 0, 1);
    const moveWeight = 1.0 - standWeight;
    const kpFrame = 360 * standWeight + 240 * moveWeight;
    const kdFrame = 88;
    const kFwStand = 0.026 * standWeight; // POSITIVE Routh-Hurwitz zero at standstill!
    const desiredTotalFwTorque = -(kpFrame * rollErr + kdFrame * bike.rollRate + kFwStand * fwMeanError);
    // Tiny velocity bleed when steering motor is carrying the turn keeps bottles near idle RPM
    const moveBleedEach = -fwMeanError * 0.008 * moveWeight;
    const requested = -desiredTotalFwTorque * 0.5 + moveBleedEach;
    fwTorqueEachNm = clamp(requested, -maxMotorTorque, maxMotorTorque);
    pushArmDeploy = Math.max(0, pushArmDeploy - dt * 3.0);
  } else {
    // Spin down smoothly under bearing friction when E-stop/Locked/Fallen
    fwTorqueEachNm = clamp(-bike.leftFlywheelOmega * 0.012, -0.35, 0.35);
    pushArmDeploy = Math.max(0, pushArmDeploy - dt * 3.0);
  }

  // Physical RPM saturation clamp: if already hitting ±ω_max, torque pushing deeper drops to 0!
  if (bike.leftFlywheelOmega >= P.flywheelMaxOmegaRadS && fwTorqueEachNm > 0) fwTorqueEachNm = 0;
  if (bike.leftFlywheelOmega <= -P.flywheelMaxOmegaRadS && fwTorqueEachNm < 0) fwTorqueEachNm = 0;

  // Integrate BOTH counter-rotating 2L flywheels inside left & right steel bottles!
  const alphaFw = fwTorqueEachNm / P.flywheelInertiaEachKgM2;
  bike.leftFlywheelOmega = clamp(
    bike.leftFlywheelOmega + alphaFw * dt,
    -P.flywheelMaxOmegaRadS,
    P.flywheelMaxOmegaRadS
  );
  bike.rightFlywheelOmega = -bike.leftFlywheelOmega;

  const flywheelTorqueNm = -2 * fwTorqueEachNm; // Real Newton's 3rd-law reaction torque on Atlas frame!
  bike.balanceTorqueNm = flywheelTorqueNm;

  // Visual flywheel angles (scaled down slightly so aliasing/strobe doesn't hide motion at 60Hz)
  bike.leftFlywheelAngle += bike.leftFlywheelOmega * 0.055 * dt;
  bike.rightFlywheelAngle += bike.rightFlywheelOmega * 0.055 * dt;
  bike.flywheelOmega = Math.abs(bike.leftFlywheelOmega);

  // Sum ALL real torques & integrate rigid-body roll angle
  const netRollTorqueNm =
    gravityTorqueNm + centrifugalTorqueNm + gyroWheelTorqueNm + flywheelTorqueNm + pushArmTorqueNm + airRollDampingNm;

  if (nextSrState === 'lying' || nextSrState === 'deploying') {
    // Supported statically by the ground / bar-end pad
    bike.rollRate = 0;
  } else {
    const rollAccel = netRollTorqueNm / P.rollInertiaKgM2;
    bike.rollRate += rollAccel * dt;
    bike.rollAngle += bike.rollRate * dt;
  }

  // Physical ground stop: realistic bar-end contact at ±68° during lay/stand, ±42° fallen threshold when E-Stopped
  if (nextSrState === 'active') {
    if (Math.abs(bike.rollAngle) >= 0.73) {
      bike.rollAngle = Math.sign(bike.rollAngle) * 0.73;
      bike.rollRate = 0;
      bike.physics.fallen = true;
    } else if (activeBalance && Math.abs(bike.rollAngle) < 0.38) {
      bike.physics.fallen = false;
    }
  } else if (Math.abs(bike.rollAngle) >= lieAngle) {
    bike.rollAngle = Math.sign(bike.rollAngle) * lieAngle;
    bike.rollRate = 0;
  }

  // 10. Real Battery & Bus Electrical Model (with internal resistance voltage sag!)
  const fwCurrentEachA = Math.abs(fwTorqueEachNm) / P.flywheelKvNmPerAmp;
  const fwPowerW =
    2 * (Math.abs(fwTorqueEachNm * bike.leftFlywheelOmega) * 0.14 + fwCurrentEachA * fwCurrentEachA * P.flywheelResistanceOhm);

  const avionicsW = bike.locked || nextSrState === 'lying' ? 2.5 : bike.eStopActive ? 3.5 : P.avionicsDrawW;
  const totalNetPowerW = avionicsW + fwPowerW + steerPowerW + pushArmPowerW + hubElecW;

  if (hubElecW < -4.0) {
    bike.regenWatts = -hubElecW;
    bike.motorWatts = avionicsW + fwPowerW + steerPowerW;
    bike.regenTotalWh += (bike.regenWatts * dt) / 3600;
  } else {
    bike.regenWatts = 0;
    bike.motorWatts = Math.max(0, totalNetPowerW);
  }

  bike.batteryPct = clamp(
    bike.batteryPct - ((totalNetPowerW * dt) / (P.packCapacityWh * 3600)) * 100,
    0,
    100
  );

  const busCurrentA = totalNetPowerW / Math.max(24, vOc);
  const busTerminalV = clamp(vOc - busCurrentA * P.packInternalResOhm, 26, 43.2);
  bike.batteryVoltage = busTerminalV;

  // Update exposed real-time physics telemetry
  bike.physics = {
    gravityTorqueNm,
    flywheelTorqueNm,
    centrifugalTorqueNm,
    gyroWheelTorqueNm,
    steerDampingTorqueNm: airRollDampingNm,
    netRollTorqueNm,
    flywheelRpmLeft: (bike.leftFlywheelOmega * 60) / (Math.PI * 2),
    flywheelRpmRight: (bike.rightFlywheelOmega * 60) / (Math.PI * 2),
    flywheelSatPct: clamp((fwAvgAbs / P.flywheelMaxOmegaRadS) * 100, 0, 100),
    flywheelMomentumNms: 2 * P.flywheelInertiaEachKgM2 * fwAvgAbs,
    flywheelCurrentA: fwCurrentEachA * 2,
    flywheelPowerW: fwPowerW,
    steerTargetDeg: (steerTargetRad * 180) / Math.PI,
    steerActualDeg: (bike.steerAngle * 180) / Math.PI,
    steerRateDegS: (bike.steerRate * 180) / Math.PI,
    steerTorqueNm,
    steerPowerW,
    hubTorqueNm,
    hubBackEmfV,
    hubCurrentA,
    busOpenCircuitV: vOc,
    busTerminalV,
    busCurrentA,
    fallen: bike.physics.fallen,
    selfRightState: nextSrState,
    pushArmDeploy,
    pushArmTorqueNm,
  };
}

export function createDefaultAlerts(): MaintenanceAlert[] {
  return [
    {
      id: 'alert-bottles',
      title: 'Dual 2L bottle rotors calibrated',
      detail: 'Left & right Ø104mm EN8 steel flywheels counter-rotating at 570 RPM quiet idle. Zero-wobble LQR active.',
      severity: 'info',
      timestamp: Date.now() - 1000 * 60 * 12,
      read: false,
    },
    {
      id: 'alert-steer',
      title: 'Steering actuator homed',
      detail: 'Head-tube worm-gear motor zeroed via AS5600 encoder (±35° range, 9.5 N·m peak).',
      severity: 'info',
      timestamp: Date.now() - 1000 * 60 * 28,
      read: false,
    },
    {
      id: 'alert-regen',
      title: 'E-ABS regen calibration active',
      detail: '36V 10S pack recovering braking energy with live internal-resistance sag monitoring.',
      severity: 'info',
      timestamp: Date.now() - 1000 * 60 * 140,
      read: true,
    },
  ];
}
