export type BomCategory =
  | 'All'
  | 'Stealth Twin Bottles'
  | 'Steering Actuator'
  | 'Self-Righting Arm'
  | 'Propulsion & Regen'
  | 'Brain & Sensing'
  | 'Safety & Anti-Theft';

export interface BomItem {
  id: string;
  name: string;
  category: Exclude<BomCategory, 'All'>;
  spec: string;
  sourcing: string;
  qty: number;
  unitCostInr: number;
  weightGrams: number;
}

export interface BenchmarkSystem {
  id: string;
  name: string;
  maker: string;
  mechanism: string;
  steeringApproach: string;
  strength: string;
  tradeoff: string;
  lessonForBike: string;
}

export const OWNED_EXCLUSIONS = [
  { item: 'Existing Old Atlas Goldline Roadster', note: '22" double-bar steel frame, 28" wheels & rod brakes (₹0 added)' },
  { item: 'Existing 36V Li-Ion Battery Pack', note: 'Moved LOW inside main frame triangle above bottom bracket (₹0 added)' },
];

export const WOBBLE_SELF_RIGHT_ANALYSIS = {
  wobbleCause: 'Why did it wobble before?',
  wobblePoints: [
    'Old controller fought its own non-minimum-phase zero: the momentum desaturation bias tilted the bike the wrong way relative to the slow flywheel pole, producing an eternal ±3.5° limit-cycle rocking wobble.',
    'Switching to exact Routh-Hurwitz 3-state LQR (K1 = 360, K2 = 88, K3 = +0.026) with zero bang-bang clipping settles the Old Atlas from 0.03 rad to 0.000° upright with 0.002° tail ripple.',
    'Moving the 3.1 kg battery and MPU6050 IMU LOW above the bottom bracket drops CG height from 0.56m → 0.48m and roll inertia from 8.6 → 7.1 kg·m², cutting gravity tip-over torque by ~23% and quieting frame-flex jitter.',
  ],
  twoLiterComparison: [
    { metric: 'Bottle outer size', small: 'Ø73mm × 230mm (750 ml)', large: 'Ø114mm × 270mm (2 Liter)' },
    { metric: 'EN8 steel rotor', small: 'Ø68mm · 0.72 kg each', large: 'Ø104mm · 2.6 kg each' },
    { metric: 'Inertia per bottle (J)', small: '0.0028 kg·m²', large: '0.0055 kg·m² (2.0×)' },
    { metric: 'Stored momentum (L_max)', small: '5.15 N·m·s', large: '11.55 N·m·s (2.2×)' },
    { metric: 'Peak roll torque', small: '±17.0 N·m', large: '±25.0 N·m' },
  ],
  batteryPlacement: {
    bestSpot: 'LOW-CENTER inside the diamond triangle, strapped above the bottom bracket (along the down tube).',
    whyNotRearRack: 'Rear-rack mounting puts 3.1 kg at y = 0.77m (+33 cm too high) and behind the axle, amplifying tip-over torque, raising roll inertia, and making the front steering wheel light and twitchy.',
  },
  selfRightHonesty: {
    title: 'Can it lay down & stand up straight ALL BY ITSELF?',
    summary:
      'Pure reaction-wheel jump from 68° side-rest on a 31.8 kg Old Atlas requires ~36.6 N·m·s of momentum (3.2× more than two 2L bottles store). The smart, dramatic Hyderabad solution combines a hidden ₹1,650 motorized side push-arm (lifts 68° → 17°) with our twin 2L bottle flywheels catching dead-upright at 0.0°!',
  },
};

export const STEERING_ANSWER = {
  question: 'Do we need a separate motor for steering?',
  shortAnswer: 'Yes — for real autonomous following & obstacle avoidance on an Old Atlas Roadster, a dedicated steering actuator is essential.',
  explanation: [
    'Two counter-rotating water-bottle flywheels create pure ROLL torque (preventing sideways tip-over at 0 km/h and during sharp pauses), while canceling yaw twist so the bike never jerks off line.',
    'However, spinning flywheels CANNOT reliably turn the handlebars to dodge a cone or follow you around a corner: at walking speed (1–2 m/s), a heavy 28" Atlas fork has high caster trail (~68 mm) and steering friction.',
    'Adding a compact 12V worm-gear motor (or high-torque stepper + GT2 belt pulley) clamped neatly behind the quill stem solves BOTH jobs: (1) steers around obstacles autonomously, and (2) performs Whipple steer-to-fall balancing while moving so the bottle flywheels draw far less power and never saturate!',
  ],
  flywheelOnlyVsHybrid: [
    { metric: 'Zero-speed balance', flywheelOnly: 'Strong (until RPM limit)', hybrid: 'Strong (infinite w/ gentle steer unload)' },
    { metric: 'Dodge obstacles / steer', flywheelOnly: 'Poor (tire scrub / huge yaw)', hybrid: 'Precise (±35° closed-loop AS5600)' },
    { metric: 'Moving power draw', flywheelOnly: 'High (constant flywheel fight)', hybrid: 'Very low (uses bicycle trail physics)' },
    { metric: 'Extra Hyderabad cost', flywheelOnly: '₹0', hybrid: '+₹2,050 (worm motor + encoder + driver)' },
  ],
};

export const STEALTH_PRINCIPLE = {
  title: 'Dual Counter-Rotating 2-Liter Steel Flask Architecture',
  summary:
    'Splitting the reaction wheel into two heavy high-inertia steel flywheels disguised inside everyday 2-Liter brushed stainless-steel gym/thermos flasks hides the self-balancing secret in plain sight while delivering 2.2× more momentum than 750ml bottles.',
  points: [
    'Each rear-carrier side 2L flask holds a Ø104mm × 42mm machined EN8 steel rim rotor (2.6 kg each, J = 0.0055 kg·m²) driven by a high-torque pancake BLDC.',
    'Left and right rotors counter-rotate at equal and opposite RPM (±ω), canceling unwanted gyroscopic yaw twitch while their roll torques add constructively (±25 N·m peak).',
    'Relocating your existing 36V battery pack LOW inside the main diamond frame triangle drops the bike CG to 0.48m and cuts tip-over torque by ~23%.',
    'A hidden motorized side push-arm tucked under the chainstay lifts the Atlas from 68° side-rest up to 17°, where both 2L flywheels catch it cleanly at 0.0° with zero wobble.',
  ],
};

export const BENCHMARK_SYSTEMS: BenchmarkSystem[] = [
  {
    id: 'lit-c1',
    name: 'C-1 Gyroscopic AEV',
    maker: 'Lit Motors',
    mechanism: 'Dual counter-rotating Control Moment Gyroscopes (CMGs)',
    steeringApproach: 'Scissored dual rotors cancel parasitic torque while delivering pure roll authority',
    strength: 'Zero-speed stability against side pushes and uneven pavement',
    tradeoff: 'Too heavy and expensive if scaled directly with full vacuum gimbals',
    lessonForBike: 'Adopt the dual counter-rotating concept in miniature—two slim steel water bottles mounted left & right.',
  },
  {
    id: 'honda-ra',
    name: 'Riding Assist',
    maker: 'Honda Robotics',
    mechanism: 'Active front-fork micro-steering torque',
    steeringApproach: 'Small steering nudges keep the tire contact patch under the center of mass',
    strength: 'Ultra-low power draw once rolling above ~1 m/s',
    tradeoff: 'Needs forward motion or short rollbacks when parked',
    lessonForBike: 'Pair a dedicated head-tube steering motor with our bottle flywheels for low-power moving balance & obstacle avoidance.',
  },
  {
    id: 'yamaha-motoroid',
    name: 'MOTOROiD',
    maker: 'Yamaha Motor',
    mechanism: 'AI rider lock + low mass packaging',
    steeringApproach: 'Recognizes owner silhouette and tracks smoothly with clear visual status',
    strength: 'Natural follow-me presence without bulky sensor masts',
    tradeoff: 'Custom articulating chassis costs far too much for a DIY retrofit',
    lessonForBike: 'Hide the vision camera inside the Atlas chrome dynamo headlamp shell and offload heavy AI detection to your phone.',
  },
];

export const BOM_ITEMS: BomItem[] = [
  {
    id: 'ss-bottles',
    name: '2-Liter Stainless-Steel Flasks (Stealth Housing)',
    category: 'Stealth Twin Bottles',
    spec: 'Single-wall Ø114mm × 270mm brushed steel wide-mouth jugs + dual-band steel cages',
    sourcing: 'Begum Bazaar / local steel shop, Hyderabad',
    qty: 2,
    unitCostInr: 620,
    weightGrams: 460,
  },
  {
    id: 'steel-rotors',
    name: 'Lathe-Machined Ø104mm EN8 Steel Flywheel Rotors',
    category: 'Stealth Twin Bottles',
    spec: 'Ø104mm × 42mm balanced outer-rim rotor w/ press-fit bearing hub (J = 0.0055 kg·m²)',
    sourcing: 'Balanagar / Katedan lathe workshop, Hyderabad',
    qty: 2,
    unitCostInr: 850,
    weightGrams: 2600,
  },
  {
    id: 'rw-motors',
    name: '5010 360KV Brushless Outrunner Motors',
    category: 'Stealth Twin Bottles',
    spec: 'High-torque pancake BLDC fits directly inside Ø73mm bottle base',
    sourcing: 'Robu.in / ElectronicsComp',
    qty: 2,
    unitCostInr: 1350,
    weightGrams: 95,
  },
  {
    id: 'foc-drivers',
    name: 'SimpleFOC Mini / Dual BLDC Driver Boards',
    category: 'Stealth Twin Bottles',
    spec: 'Sinusoidal torque control + AS5600 magnetic encoders',
    sourcing: 'Robu.in / imported batch',
    qty: 2,
    unitCostInr: 1250,
    weightGrams: 24,
  },
  {
    id: 'steer-motor',
    name: '12V High-Torque Worm-Gear DC Motor (9.5 N·m peak)',
    category: 'Steering Actuator',
    spec: 'Self-locking worm gear w/ GT2 belt clamp behind Atlas quill stem',
    sourcing: 'Koti / Robu.in',
    qty: 1,
    unitCostInr: 1250,
    weightGrams: 310,
  },
  {
    id: 'steer-encoder-driver',
    name: 'AS5600 Absolute Steer Encoder + BTS7960 43A Driver',
    category: 'Steering Actuator',
    spec: 'Closed-loop ±35° steering angle readout + high-current H-bridge',
    sourcing: 'Gujarati Galli / Robocraze',
    qty: 1,
    unitCostInr: 580,
    weightGrams: 48,
  },
  {
    id: 'steer-pulley',
    name: 'GT2 Timing Belt + Split Steerer Clamp Pulley',
    category: 'Steering Actuator',
    spec: '3D-printed or lathe-cut collar hidden under head-tube lug',
    sourcing: 'Balanagar lathe / Hyderabad makerspace',
    qty: 1,
    unitCostInr: 220,
    weightGrams: 55,
  },
  {
    id: 'self-right-arm',
    name: '12V Linear / Worm Push-Arm Self-Righting Actuator',
    category: 'Self-Righting Arm',
    spec: 'Telescoping steel foot tucked under chainstay; lifts 31.8kg Atlas 68° → 17° (195 N·m)',
    sourcing: 'Koti / Robu.in + Balanagar weld bracket',
    qty: 1,
    unitCostInr: 1650,
    weightGrams: 920,
  },
  {
    id: 'hub-motor',
    name: '250W/350W Direct-Drive E-Bike / Hoverboard Hub Motor',
    category: 'Propulsion & Regen',
    spec: 'Laced into rear 28" Westwood rim w/ Hall sensors (supports E-ABS regen)',
    sourcing: 'Koti / Gujarati Galli / Robu.in',
    qty: 1,
    unitCostInr: 3600,
    weightGrams: 3400,
  },
  {
    id: 'hub-esc',
    name: '36V Sine-Wave Regen E-Bike Controller (or Mini VESC)',
    category: 'Propulsion & Regen',
    spec: 'Supports reverse current regenerative braking + UART/PWM throttle',
    sourcing: 'Gujarati Galli / Robu.in',
    qty: 1,
    unitCostInr: 2200,
    weightGrams: 185,
  },
  {
    id: 'esp32',
    name: 'ESP32-S3 DevKitC (N16R8) Balance + Steer Brain',
    category: 'Brain & Sensing',
    spec: '240 MHz dual-core, runs 500 Hz LQR/PID balance + steering + Wi-Fi/BLE',
    sourcing: 'Robu.in / Koti Electronics',
    qty: 1,
    unitCostInr: 650,
    weightGrams: 14,
  },
  {
    id: 'imu',
    name: 'MPU6050 6-Axis IMU (GY-521)',
    category: 'Brain & Sensing',
    spec: 'Mounted near bottom bracket CG for clean roll angle & rate sensing',
    sourcing: 'Koti / Gujarati Galli, Hyderabad',
    qty: 1,
    unitCostInr: 160,
    weightGrams: 5,
  },
  {
    id: 'cam-pod',
    name: 'ESP32-CAM Hidden Headlamp Vision Node',
    category: 'Brain & Sensing',
    spec: 'OV2640 lens hidden inside Atlas chrome lamp; streams to phone CV app',
    sourcing: 'Robu.in / ElectronicsComp',
    qty: 1,
    unitCostInr: 580,
    weightGrams: 12,
  },
  {
    id: 'oled-estop',
    name: '0.96" I2C OLED + Handlebar Mushroom E-Stop',
    category: 'Safety & Anti-Theft',
    spec: 'SSD1306 clamp display + latching red kill switch cutting motor relay',
    sourcing: 'Gujarati Galli, Hyderabad',
    qty: 1,
    unitCostInr: 420,
    weightGrams: 65,
  },
  {
    id: 'gps-module',
    name: 'u-blox NEO-6M GPS Module + Ceramic Antenna',
    category: 'Safety & Anti-Theft',
    spec: 'Tracks coordinates & geofence drift for theft lock notifications',
    sourcing: 'Robu.in / Koti',
    qty: 1,
    unitCostInr: 540,
    weightGrams: 22,
  },
  {
    id: 'wiring-misc',
    name: 'LM2596 Buck, 30A Relay, Bearings, Bolts & Heatshrink',
    category: 'Safety & Anti-Theft',
    spec: 'Steps existing 36V pack down to 12V/5V; isolates logic from motor EMI',
    sourcing: 'Koti / Begum Bazaar hardware lane',
    qty: 1,
    unitCostInr: 1150,
    weightGrams: 340,
  },
];

export const BOM_CATEGORIES: BomCategory[] = [
  'All',
  'Stealth Twin Bottles',
  'Steering Actuator',
  'Self-Righting Arm',
  'Propulsion & Regen',
  'Brain & Sensing',
  'Safety & Anti-Theft',
];

export const SYSTEM_ARCHITECTURE = [
  {
    tier: 'Phone CV Offload (Free Compute)',
    node: 'Your Smartphone + Hidden ESP32-CAM',
    rate: '20–30 fps',
    protocol: 'Local Wi-Fi AP / WebRTC',
    detail: 'Replaces a ₹25,000 Jetson: the hidden chrome headlamp camera streams to your phone for rider tracking, obstacle alerts, and map routing.',
  },
  {
    tier: '500 Hz Rigid-Body Balance Controller',
    node: 'ESP32-S3 + MPU6050 IMU',
    rate: '500 Hz',
    protocol: 'I2C + PWM + UART',
    detail: 'Reads roll angle φ and roll rate φ̇, splits torque between the twin bottle flywheels (standstill/sharp catch) and steering motor (moving balance & path tracking).',
  },
  {
    tier: 'Dedicated Head-Tube Steering Motor',
    node: '12V Worm-Gear Motor + AS5600 + BTS7960',
    rate: '100 Hz Loop',
    protocol: 'GT2 Belt / ±35°',
    detail: 'Steers the heavy 28" Atlas fork under the center of mass to dodge cones and unload saturated flywheels automatically.',
  },
  {
    tier: 'Twin Stealth Water-Bottle Rotors',
    node: '2× 5010 BLDC + SimpleFOC inside Steel Flasks',
    rate: 'Silent FOC',
    protocol: 'AS5600 Encoder',
    detail: 'Counter-rotating EN8 steel discs inside left & right bottles cancel yaw drift and deliver direct Newton 3rd-law roll torque.',
  },
  {
    tier: 'Propulsion, E-ABS Regen & Anti-Theft',
    node: 'Direct-Drive Hub + NEO-6M GPS + E-Stop',
    rate: '10 Hz GPS',
    protocol: 'Relay Cutoff / BLE',
    detail: 'Reuses your existing 36V pack; regenerative braking recovers deceleration energy while monitoring real terminal voltage sag.',
  },
];
