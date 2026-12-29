import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATLAS_PHYSICS,
  createInitialWorld,
  stepSimulation,
  localToGps,
  computeBatteryVoltage,
  uprightBike,
  layDownBike,
  standUpBike,
  createObstacleAhead,
} from './physics';

test('unactuated inverted pendulum falls under real gravity torque (not faked)', () => {
  const world = createInitialWorld();
  world.bike.eStopActive = true; // cuts balancing motors
  world.bike.speed = 0;
  world.bike.rollAngle = 0.08; // slight tilt ~4.6 deg
  world.bike.rollRate = 0;

  for (let i = 0; i < 180; i++) {
    stepSimulation(world, { dt: 0.015 });
  }
  assert.ok(
    world.bike.physics.gravityTorqueNm > 40,
    `gravity torque should grow as bike tips, got ${world.bike.physics.gravityTorqueNm.toFixed(1)} Nm`
  );
  assert.ok(
    Math.abs(world.bike.rollAngle) > 0.65 && world.bike.physics.fallen,
    `unactuated bike should fall over under gravity, roll=${world.bike.rollAngle.toFixed(2)}`
  );
});

test('dual counter-rotating bottle flywheels satisfy Newton 3rd law and cancel yaw', () => {
  const world = createInitialWorld();
  world.bike.speed = 0;
  world.rider.paused = true;
  world.bike.x = 0;
  world.bike.z = 0;
  world.rider.x = world.bike.targetDistanceM;
  world.rider.z = 0;

  // Apply realistic 1.8 N·m·s lateral hand bump (absorbed within physical angular momentum capacity)
  stepSimulation(world, { dt: 0.016, disturbanceTorqueNs: 1.8 });

  assert.ok(
    Math.abs(world.bike.leftFlywheelOmega + world.bike.rightFlywheelOmega) < 1e-6,
    'left and right bottle flywheels must counter-rotate equally to cancel yaw coupling'
  );
  assert.ok(
    Math.abs(world.bike.physics.flywheelTorqueNm) > 0.5,
    `flywheels should generate real reaction torque, got ${world.bike.physics.flywheelTorqueNm.toFixed(2)} Nm`
  );

  // Settle back upright
  for (let i = 0; i < 280; i++) {
    stepSimulation(world, { dt: 0.016 });
  }
  assert.ok(
    Math.abs(world.bike.rollAngle) < 0.08,
    `Atlas bike should self-balance upright after 1.8 N·m·s bump, roll=${world.bike.rollAngle.toFixed(3)}`
  );
  assert.ok(
    Math.abs(world.bike.leftFlywheelOmega) <= ATLAS_PHYSICS.flywheelMaxOmegaRadS + 1e-6,
    'flywheel speed must respect physical RPM saturation limit'
  );
});

test('moving steering actuator generates real centrifugal turn-in torque and obeys rate/torque limits', () => {
  const world = createInitialWorld();
  world.bike.speed = 3.2;
  world.bike.heading = 0;
  world.rider.x = 12;
  world.rider.z = 8; // sharp turn to right
  world.rider.paused = true;
  world.obstacles = [];

  let peakSteerTorque = 0;
  let peakCentrifugal = 0;
  for (let i = 0; i < 80; i++) {
    stepSimulation(world, { dt: 0.016 });
    peakSteerTorque = Math.max(peakSteerTorque, Math.abs(world.bike.physics.steerTorqueNm));
    peakCentrifugal = Math.max(peakCentrifugal, Math.abs(world.bike.physics.centrifugalTorqueNm));
    assert.ok(
      Math.abs(world.bike.steerAngle) <= ATLAS_PHYSICS.steerMaxAngleRad + 1e-4,
      'steering angle must obey mechanical stops'
    );
  }
  assert.ok(peakSteerTorque > 0.5 && peakSteerTorque <= ATLAS_PHYSICS.steerMaxTorqueNm + 1e-4);
  assert.ok(peakCentrifugal > 5.0, `expected centrifugal roll torque while turning, got ${peakCentrifugal.toFixed(1)}`);
});

test('manual rider input overrides auto mode and moves/turns the walking person', () => {
  const world = createInitialWorld();
  const startX = world.rider.x;
  const startZ = world.rider.z;
  const startHeading = world.rider.heading;

  for (let i = 0; i < 50; i++) {
    stepSimulation(world, { dt: 0.02, riderInput: { forward: 1, turn: 0.8, jog: true } });
  }
  assert.equal(world.rider.autoMode, false);
  assert.ok(Math.hypot(world.rider.x - startX, world.rider.z - startZ) > 1.8, 'rider should walk/jog forward');
  assert.ok(Math.abs(world.rider.heading - startHeading) > 0.5, 'rider should turn when A/D held');
});

test('dynamic infinite-grid obstacles spawn ahead and despawn when far behind or expired', () => {
  const world = createInitialWorld();
  world.obstacles = [];
  world.obstacleSpawnCooldown = 0.05;

  for (let i = 0; i < 300; i++) {
    stepSimulation(world, { dt: 0.03, riderInput: { forward: 1, turn: 0, jog: true } });
  }
  assert.ok(world.obstacles.length > 0, 'dynamic obstacles should spawn ahead of moving rider');

  // Force one far behind and verify cleanup
  const old = createObstacleAhead(world, { dist: -40, lateralOffset: 0 });
  world.obstacles.push(old);
  stepSimulation(world, { dt: 0.02 });
  assert.ok(
    !world.obstacles.some((o) => o.id === old.id),
    'distant behind obstacle should despawn cleanly'
  );
});

test('hub motor regenerative braking recovers power and models battery terminal voltage sag', () => {
  const world = createInitialWorld();
  world.obstacles = [];
  world.bike.speed = 4.2;
  world.bike.eStopActive = true;

  let peakRegen = 0;
  for (let i = 0; i < 120; i++) {
    stepSimulation(world, { dt: 0.025 });
    if (world.bike.regenWatts > peakRegen) peakRegen = world.bike.regenWatts;
  }

  assert.equal(world.bike.mode, 'estop');
  assert.ok(peakRegen > 40, `expected regenerative braking watts > 40W, got ${peakRegen.toFixed(1)}W`);
  assert.ok(world.bike.speed < 0.25, `expected hub regen braking to slow down bike, got ${world.bike.speed.toFixed(2)}`);

  // Reset upright and check voltage sag under hard acceleration
  uprightBike(world);
  world.bike.eStopActive = false;
  world.bike.speed = 0.4;
  world.rider.x = 20;
  world.rider.z = 0;
  stepSimulation(world, { dt: 0.02 });
  assert.ok(
    world.bike.physics.busTerminalV < world.bike.physics.busOpenCircuitV,
    'terminal voltage must sag below open-circuit voltage under motor current draw'
  );
});

test('bicycle avoids obstacle directly in front on infinite grid', () => {
  const world = createInitialWorld();
  world.dynamicObstaclesEnabled = false;
  world.obstacles = [
    {
      id: 'blocker',
      x: world.bike.x + 3.0,
      z: world.bike.z,
      vx: 0,
      vz: 0,
      radius: 0.45,
      kind: 'cone',
      height: 0.74,
      age: 1,
      lifetime: 60,
      fade: 1,
      rotationY: 0,
    },
  ];
  world.rider.x = world.bike.x + 11;
  world.rider.z = world.bike.z;
  world.rider.paused = true;

  let minDist = Infinity;
  for (let i = 0; i < 280; i++) {
    stepSimulation(world, { dt: 0.02 });
    const d = Math.hypot(world.bike.x - world.obstacles[0].x, world.bike.z - world.obstacles[0].z);
    if (d < minDist) minDist = d;
  }
  assert.ok(minDist >= 0.78, `bike stayed clear of obstacle, min=${minDist.toFixed(2)}`);
});

test('theft lock geofence alarm, waypoint routing, and GPS curve stay valid', () => {
  const world = createInitialWorld();
  world.dynamicObstaclesEnabled = false;
  world.obstacles = [];
  world.bike.locked = true;
  world.bike.geofenceCenter = { x: world.bike.x, z: world.bike.z };
  world.bike.geofenceRadiusM = 5;

  stepSimulation(world, { dt: 0.02 });
  assert.equal(world.bike.theftAlarm, false);
  stepSimulation(world, { dt: 0.02, tamperPush: { dx: 6.5, dz: 0 } });
  assert.equal(world.bike.theftAlarm, true);

  // Unlock and route to waypoint
  world.bike.locked = false;
  world.bike.theftAlarm = false;
  uprightBike(world);
  world.bike.x = 0;
  world.bike.z = 0;
  world.bike.heading = 0;
  world.waypoints = [{ id: 'wp-1', x: 5, z: 0, label: 'Target' }];
  world.activeWaypointIdx = 0;
  for (let i = 0; i < 320; i++) {
    stepSimulation(world, { dt: 0.025 });
    if (world.waypoints.length === 0) break;
  }
  assert.equal(world.waypoints.length, 0);
  assert.equal(world.bike.mode, 'follow');

  const g0 = localToGps(0, 0);
  assert.ok(g0.lat > 17.4 && g0.lat < 17.45);
  assert.ok(computeBatteryVoltage(100) > computeBatteryVoltage(0));
});

test('3-state LQR eliminates standstill wobble to < 0.1 deg with 2L bottles and low CG', () => {
  const world = createInitialWorld();
  world.rider.paused = true;
  world.bike.speed = 0;
  world.bike.rollAngle = 0.03;

  let tailMaxDeg = 0;
  for (let i = 0; i < 600; i++) {
    stepSimulation(world, { dt: 0.016 });
    if (i > 300) {
      tailMaxDeg = Math.max(tailMaxDeg, Math.abs((world.bike.rollAngle * 180) / Math.PI));
    }
  }
  assert.ok(tailMaxDeg < 0.1, `standstill wobble should settle below 0.1 deg, got ${tailMaxDeg.toFixed(4)} deg`);
  assert.ok(
    ATLAS_PHYSICS.flywheelInertiaEachKgM2 >= 0.005,
    '2-Liter bottles should deliver >= 0.005 kg·m² inertia each'
  );
  assert.ok(ATLAS_PHYSICS.comHeightM <= 0.5, 'low-triangle battery should keep CG <= 0.5m');
});

test('Old Atlas lays down to 68 deg and stands up straight all by itself via push-arm + 2L flywheel catch', () => {
  const world = createInitialWorld();
  world.rider.paused = true;
  world.bike.speed = 0;

  layDownBike(world);
  for (let i = 0; i < 160; i++) {
    stepSimulation(world, { dt: 0.016 });
  }
  assert.equal(world.bike.physics.selfRightState, 'lying');
  assert.ok(Math.abs(world.bike.rollAngle) > 1.1, 'bike should rest near 68° side angle');

  let sawLifting = false;
  let sawCatching = false;
  let peakArmTorque = 0;
  standUpBike(world);
  for (let i = 0; i < 360; i++) {
    stepSimulation(world, { dt: 0.016 });
    const sr: string = world.bike.physics.selfRightState;
    if (sr === 'lifting') sawLifting = true;
    if (sr === 'catching') sawCatching = true;
    peakArmTorque = Math.max(peakArmTorque, Math.abs(world.bike.physics.pushArmTorqueNm));
  }
  assert.ok(sawLifting, 'expected motorized push-arm lifting phase');
  assert.ok(sawCatching, 'expected 2L flywheel catch phase');
  assert.ok(peakArmTorque > 100, `expected strong actuator lift torque, got ${peakArmTorque.toFixed(0)} Nm`);
  assert.equal(world.bike.physics.selfRightState, 'active');
  assert.ok(
    Math.abs((world.bike.rollAngle * 180) / Math.PI) < 0.5,
    `bike should finish dead upright, got ${((world.bike.rollAngle * 180) / Math.PI).toFixed(2)} deg`
  );
});
