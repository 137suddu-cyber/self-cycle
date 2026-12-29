import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  stepSimulation,
  type BikeState,
  type Obstacle,
  type RiderInput,
  type SimWorld,
} from '../sim/physics';
import { createOledScreenTexture, createProceduralTextures } from './textures';
import { buildAtlasBicycleRig, buildObstacleMesh, buildRiderRig } from './bicycleModel';

export type CameraPreset = 'chase' | 'bottles' | 'handlebar' | 'profile' | 'overhead';

export interface CvDetection {
  id: string;
  label: string;
  kind: 'rider' | 'obstacle';
  relFwd: number;
  relRight: number;
  dist: number;
  height: number;
  width: number;
}

export interface CvFrameData {
  bikeHeading: number;
  bikeSpeed: number;
  bikeRoll: number;
  bikeSteer: number;
  batteryPct: number;
  regenWatts: number;
  avoidanceActive: boolean;
  eStopActive: boolean;
  locked: boolean;
  theftAlarm: boolean;
  mode: BikeState['mode'];
  targetDistanceM: number;
  detections: CvDetection[];
}

export interface PendingImpulse {
  rollTorqueNs?: number;
  tamper?: { dx: number; dz: number };
}

interface DigitalTwinCanvasProps {
  worldRef: React.MutableRefObject<SimWorld>;
  riderInputRef: React.MutableRefObject<RiderInput>;
  cvFrameRef: React.MutableRefObject<CvFrameData>;
  pendingImpulseRef: React.MutableRefObject<PendingImpulse>;
  cameraPreset: CameraPreset;
  bottleReveal: boolean;
  isDark: boolean;
  onTelemetry: (snapshot: BikeState, waypointCount: number, riderAuto: boolean, obstacleCount: number) => void;
  onAutoAlarm?: () => void;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

/** Analytic anti-aliased infinite ground grid shader (zero tiling seams, horizon fade) */
function createInfiniteGridMaterial(isDark: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    uniforms: {
      uCenter: { value: new THREE.Vector2(0, 0) },
      uBaseColor: { value: new THREE.Color(isDark ? 0x10151c : 0xe4e9ef) },
      uMinorColor: { value: new THREE.Color(isDark ? 0x1f2b38 : 0xc6d0dc) },
      uMajorColor: { value: new THREE.Color(isDark ? 0x33475c : 0x9aa9ba) },
      uFogColor: { value: new THREE.Color(isDark ? 0x0d1218 : 0xe2e7ee) },
      uAxisXColor: { value: new THREE.Color(isDark ? 0x475569 : 0x64748b) },
      uFadeDist: { value: 62.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec2 uCenter;
      uniform vec3 uBaseColor;
      uniform vec3 uMinorColor;
      uniform vec3 uMajorColor;
      uniform vec3 uFogColor;
      uniform vec3 uAxisXColor;
      uniform float uFadeDist;
      varying vec3 vWorldPos;

      float gridLine(vec2 coord, float scale, float lineWidth) {
        vec2 p = coord / scale;
        vec2 grid = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(0.0005));
        float d = min(grid.x, grid.y);
        return 1.0 - clamp(d / lineWidth, 0.0, 1.0);
      }

      void main() {
        float minor = gridLine(vWorldPos.xz, 1.0, 1.15);
        float major = gridLine(vWorldPos.xz, 5.0, 1.55);

        vec3 col = mix(uBaseColor, uMinorColor, minor * 0.65);
        col = mix(col, uMajorColor, major * 0.92);

        // Subtle origin X/Z reference lines
        float axisZ = 1.0 - smoothstep(0.0, 0.06, abs(vWorldPos.z));
        float axisX = 1.0 - smoothstep(0.0, 0.06, abs(vWorldPos.x));
        col = mix(col, uAxisXColor, max(axisX, axisZ) * 0.4);

        // Radial fade seamlessly into horizon sky color
        float dist = length(vWorldPos.xz - uCenter);
        float fogFactor = smoothstep(uFadeDist * 0.25, uFadeDist, dist);
        col = mix(col, uFogColor, fogFactor);

        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export const DigitalTwinCanvas: React.FC<DigitalTwinCanvasProps> = ({
  worldRef,
  riderInputRef,
  cvFrameRef,
  pendingImpulseRef,
  cameraPreset,
  bottleReveal,
  isDark,
  onTelemetry,
  onAutoAlarm,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const presetRef = useRef<CameraPreset>(cameraPreset);
  const revealRef = useRef<boolean>(bottleReveal);
  const isDarkRef = useRef<boolean>(isDark);
  const onTelemetryRef = useRef(onTelemetry);
  const onAutoAlarmRef = useRef(onAutoAlarm);
  const userTransitionActiveRef = useRef(true);
  const themeDirtyRef = useRef(true);

  useEffect(() => {
    presetRef.current = cameraPreset;
    userTransitionActiveRef.current = true;
  }, [cameraPreset]);

  useEffect(() => {
    revealRef.current = bottleReveal;
    worldRef.current.bike.bottleReveal = bottleReveal;
  }, [bottleReveal, worldRef]);

  useEffect(() => {
    isDarkRef.current = isDark;
    themeDirtyRef.current = true;
  }, [isDark]);

  useEffect(() => {
    onTelemetryRef.current = onTelemetry;
  }, [onTelemetry]);

  useEffect(() => {
    onAutoAlarmRef.current = onAutoAlarm;
  }, [onAutoAlarm]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgDark = new THREE.Color(0x0d1218);
    const bgLight = new THREE.Color(0xe2e7ee);
    scene.background = (isDarkRef.current ? bgDark : bgLight).clone();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 180);
    camera.position.set(-2.5, 1.9, 3.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 0.45;
    controls.maxDistance = 42;
    controls.addEventListener('start', () => {
      userTransitionActiveRef.current = false;
    });

    // Crisp studio-daylight 3-point lighting rig (no muddy shadows; makes black enamel + chrome + gold pop!)
    const hemiLight = new THREE.HemisphereLight(0xeef5ff, 0x3b424c, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dd, 2.35);
    keyLight.position.set(16, 26, 18);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -20;
    keyLight.shadow.camera.right = 20;
    keyLight.shadow.camera.top = 20;
    keyLight.shadow.camera.bottom = -20;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 70;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.05);
    rimLight.position.set(-18, 12, -16);
    scene.add(rimLight);

    // Subtle soft shadow receiver plane riding under the infinite grid for crisp cast shadows on GPU
    const shadowCatcherGeo = new THREE.PlaneGeometry(44, 44);
    const shadowCatcherMat = new THREE.ShadowMaterial({ opacity: 0.24 });
    const shadowCatcher = new THREE.Mesh(shadowCatcherGeo, shadowCatcherMat);
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.y = 0.004;
    shadowCatcher.receiveShadow = true;
    scene.add(shadowCatcher);

    // Infinite analytic shader grid plane that smoothly tracks the bicycle across the universe
    const gridGeo = new THREE.PlaneGeometry(180, 180);
    const gridMat = createInfiniteGridMaterial(isDarkRef.current);
    const gridMesh = new THREE.Mesh(gridGeo, gridMat);
    gridMesh.rotation.x = -Math.PI / 2;
    gridMesh.position.y = 0;
    scene.add(gridMesh);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);

    // Dynamic obstacle mesh registry (meshes added & disposed as obstacles come & go!)
    const obstacleMeshes = new Map<string, { group: THREE.Group; dispose: () => void }>();

    const syncObstacles = (obstacles: Obstacle[]) => {
      const aliveIds = new Set<string>();
      for (const obs of obstacles) {
        aliveIds.add(obs.id);
        let entry = obstacleMeshes.get(obs.id);
        if (!entry) {
          entry = buildObstacleMesh(obs, textures);
          scene.add(entry.group);
          obstacleMeshes.set(obs.id, entry);
        }
        entry.group.position.set(obs.x, 0, obs.z);
        const s = 0.25 + obs.fade * 0.75;
        entry.group.scale.set(s, obs.fade < 0.02 ? 0.01 : s, s);
        entry.group.visible = obs.fade > 0.02;
      }
      for (const [id, entry] of obstacleMeshes.entries()) {
        if (!aliveIds.has(id)) {
          scene.remove(entry.group);
          entry.dispose();
          obstacleMeshes.delete(id);
        }
      }
    };

    // Geofence ring
    const geofenceGeo = new THREE.RingGeometry(0.975, 1.0, 64);
    const geofenceMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const geofenceMesh = new THREE.Mesh(geofenceGeo, geofenceMat);
    geofenceMesh.rotation.x = -Math.PI / 2;
    geofenceMesh.position.y = 0.03;
    geofenceMesh.visible = false;
    scene.add(geofenceMesh);

    // Waypoints pool
    const wpGroup = new THREE.Group();
    const wpGeo = new THREE.ConeGeometry(0.24, 0.7, 12);
    const wpMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.7,
      roughness: 0.3,
    });
    const wpMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(wpGeo, wpMat);
      m.rotation.x = Math.PI;
      m.visible = false;
      wpGroup.add(m);
      wpMeshes.push(m);
    }
    scene.add(wpGroup);

    // Single authentic Old Atlas Goldline Super 3D Digital Twin
    const oled = createOledScreenTexture(maxAniso);
    const atlasRig = buildAtlasBicycleRig(textures, oled);
    scene.add(atlasRig.root);

    const riderRig = buildRiderRig(textures);
    scene.add(riderRig.root);

    let revealBlend = revealRef.current ? 1 : 0;

    const syncSceneFromWorld = () => {
      const w = worldRef.current;
      const b = w.bike;
      const r = w.rider;

      // Infinite grid tracks bike seamlessly
      gridMesh.position.x = b.x;
      gridMesh.position.z = b.z;
      shadowCatcher.position.x = b.x;
      shadowCatcher.position.z = b.z;
      gridMat.uniforms.uCenter.value.set(b.x, b.z);

      // Move directional key shadow frustum with bike so shadows stay razor-sharp everywhere
      keyLight.position.set(b.x + 14, 24, b.z + 16);
      keyLight.target.position.set(b.x, 0, b.z);
      keyLight.target.updateMatrixWorld();

      // Sync Old Atlas Goldline bicycle kinematics
      atlasRig.root.position.set(b.x, 0, b.z);
      atlasRig.root.rotation.y = -b.heading;
      atlasRig.leanGroup.rotation.x = b.rollAngle;
      // Tire sidewall clearance so the 28" wheels & bar-end bumper rest on y=0 cleanly at 68°
      atlasRig.leanGroup.position.y = Math.sin(Math.abs(b.rollAngle)) * 0.03;
      atlasRig.steerGroup.rotation.y = b.steerAngle;
      atlasRig.rearWheel.rotation.z = -b.wheelRotation;
      atlasRig.frontWheel.rotation.z = -b.wheelRotation;
      atlasRig.crankGroup.rotation.z = -b.crankAngle;

      // Animate motorized self-righting side push-arm (folds flush under chainstay when riding)
      const armDeploy = b.physics.pushArmDeploy;
      const armSide = b.rollAngle < -0.05 ? -1 : 1;
      atlasRig.pushArmPivot.position.z = armSide * 0.082;
      atlasRig.pushArmPivot.rotation.x = armSide * armDeploy * 0.42;
      atlasRig.pushArmPivot.rotation.z = armDeploy * 1.18;
      atlasRig.pushArmExt.position.x = -0.24 - armDeploy * 0.30;

      // Twin counter-rotating 2L stealth bottle flywheels!
      if (atlasRig.bottles[0]) atlasRig.bottles[0].rotorGroup.rotation.y = b.leftFlywheelAngle;
      if (atlasRig.bottles[1]) atlasRig.bottles[1].rotorGroup.rotation.y = b.rightFlywheelAngle;

      // Smooth cutaway reveal: outer brushed stainless-steel 2L bottles slide up/out + turn translucent
      for (const bt of atlasRig.bottles) {
        bt.shellMat.opacity = 1.0 - revealBlend * 0.76;
        bt.shellMat.depthWrite = revealBlend < 0.15;
        bt.shellGroup.position.y = revealBlend * 0.056;
        bt.shellGroup.position.z = bt.side * revealBlend * 0.052;
      }
      // Also subtly fade steering motor cover during reveal so hidden quill-stem actuator stands out
      atlasRig.steerMotorCoverMat.opacity = 1.0 - revealBlend * 0.48;
      atlasRig.steerMotorCoverMat.emissive.setHex(revealBlend > 0.2 ? 0x0ea5e9 : 0x000000);
      atlasRig.steerMotorCoverMat.emissiveIntensity = revealBlend * 0.25;

      if (b.eStopActive || b.theftAlarm || b.physics.fallen) {
        atlasRig.batteryStripMat.color.setHex(0xef4444);
        atlasRig.batteryStripMat.emissive.setHex(0xef4444);
        atlasRig.batteryStripMat.emissiveIntensity = 2.0;
        atlasRig.tailLightMat.emissiveIntensity = 2.6;
      } else if (b.locked) {
        atlasRig.batteryStripMat.color.setHex(0xf59e0b);
        atlasRig.batteryStripMat.emissive.setHex(0xd97706);
        atlasRig.batteryStripMat.emissiveIntensity = 1.4;
        atlasRig.tailLightMat.emissiveIntensity = 0.8;
      } else if (b.regenWatts > 5) {
        atlasRig.batteryStripMat.color.setHex(0x10b981);
        atlasRig.batteryStripMat.emissive.setHex(0x10b981);
        atlasRig.batteryStripMat.emissiveIntensity = 1.9;
        atlasRig.tailLightMat.emissiveIntensity = 2.3;
      } else {
        atlasRig.batteryStripMat.color.setHex(0x38bdf8);
        atlasRig.batteryStripMat.emissive.setHex(0x0ea5e9);
        atlasRig.batteryStripMat.emissiveIntensity = 1.25;
        atlasRig.tailLightMat.emissiveIntensity = 0.9;
      }

      const restY = (atlasRig.eStopCapMesh.userData.restY as number) ?? atlasRig.eStopCapMesh.position.y;
      atlasRig.eStopCapMesh.position.y = b.eStopActive ? restY - 0.011 : restY;
      atlasRig.visionConeMesh.visible = !b.locked && !b.eStopActive && !b.physics.fallen;

      // Sync articulated walking rider
      riderRig.root.position.set(r.x, 0, r.z);
      riderRig.root.rotation.y = -r.heading;

      const phase = r.walkPhase;
      const moveAmt = Math.min(1, Math.abs(r.speed) / 1.5);
      const strideDir = r.speed >= -0.05 ? 1 : -1;
      const stride = Math.sin(phase) * 0.46 * moveAmt * strideDir;
      const strideOpp = Math.sin(phase + Math.PI) * 0.46 * moveAmt * strideDir;

      riderRig.pelvis.position.y = 0.90 + Math.abs(Math.sin(phase)) * 0.03 * moveAmt;
      riderRig.pelvis.rotation.y = Math.sin(phase) * 0.08 * moveAmt;
      riderRig.torsoGroup.rotation.y = -Math.sin(phase) * 0.14 * moveAmt;
      riderRig.torsoGroup.rotation.z = -0.05 * moveAmt * strideDir;

      riderRig.leftThigh.rotation.z = stride;
      riderRig.rightThigh.rotation.z = strideOpp;
      riderRig.leftKnee.rotation.z = -Math.max(0, Math.sin(phase - 0.7)) * 0.62 * moveAmt;
      riderRig.rightKnee.rotation.z = -Math.max(0, Math.sin(phase + Math.PI - 0.7)) * 0.62 * moveAmt;

      riderRig.leftUpperArm.rotation.z = strideOpp * 0.74;
      riderRig.rightUpperArm.rotation.z = stride * 0.74;
      riderRig.leftElbow.rotation.z = 0.28 + Math.max(0, strideOpp) * 0.36;
      riderRig.rightElbow.rotation.z = 0.28 + Math.max(0, stride) * 0.36;

      riderRig.targetRing.visible = b.mode === 'follow';

      // Dynamic obstacles
      syncObstacles(w.obstacles);

      // Geofence & waypoints
      geofenceMesh.visible = b.locked;
      if (b.locked) {
        geofenceMesh.position.set(b.geofenceCenter.x, 0.03, b.geofenceCenter.z);
        geofenceMesh.scale.set(b.geofenceRadiusM, b.geofenceRadiusM, 1);
        geofenceMat.color.setHex(b.theftAlarm ? 0xef4444 : 0xf59e0b);
      }

      for (let i = 0; i < wpMeshes.length; i++) {
        const wp = w.waypoints[i];
        if (wp && i >= w.activeWaypointIdx) {
          wpMeshes[i].visible = true;
          wpMeshes[i].position.set(wp.x, 0.9 + Math.sin(b.simTimeSec * 4 + i) * 0.1, wp.z);
        } else {
          wpMeshes[i].visible = false;
        }
      }
    };

    const updateCvFrame = () => {
      const w = worldRef.current;
      const b = w.bike;
      const cosH = Math.cos(b.heading);
      const sinH = Math.sin(b.heading);
      const detections: CvDetection[] = [];

      const project = (tx: number, tz: number) => {
        const dx = tx - b.x;
        const dz = tz - b.z;
        return {
          relFwd: dx * cosH + dz * sinH,
          relRight: -dx * sinH + dz * cosH,
          dist: Math.hypot(dx, dz),
        };
      };

      const rp = project(w.rider.x, w.rider.z);
      if (rp.relFwd > 0.35 && rp.dist < 16) {
        detections.push({
          id: 'rider',
          label: 'RIDER LOCK',
          kind: 'rider',
          relFwd: rp.relFwd,
          relRight: rp.relRight,
          dist: rp.dist,
          height: 1.72,
          width: 0.62,
        });
      }
      for (const obs of w.obstacles) {
        if (obs.fade < 0.2) continue;
        const op = project(obs.x, obs.z);
        if (op.relFwd > 0.35 && op.dist < 14 && Math.abs(op.relRight) < op.relFwd * 1.35 + 1.8) {
          detections.push({
            id: obs.id,
            label: obs.kind.toUpperCase(),
            kind: 'obstacle',
            relFwd: op.relFwd,
            relRight: op.relRight,
            dist: op.dist,
            height: obs.height,
            width: obs.radius * 2,
          });
        }
      }

      cvFrameRef.current = {
        bikeHeading: b.heading,
        bikeSpeed: b.speed,
        bikeRoll: b.rollAngle,
        bikeSteer: b.steerAngle,
        batteryPct: b.batteryPct,
        regenWatts: b.regenWatts,
        avoidanceActive: b.avoidanceActive,
        eStopActive: b.eStopActive,
        locked: b.locked,
        theftAlarm: b.theftAlarm,
        mode: b.mode,
        targetDistanceM: b.targetDistanceM,
        detections,
      };
    };

    const computePresetCamera = (outPos: THREE.Vector3, outTarget: THREE.Vector3) => {
      const b = worldRef.current.bike;
      const cosH = Math.cos(b.heading);
      const sinH = Math.sin(b.heading);
      const rx = -sinH;
      const rz = cosH;

      switch (presetRef.current) {
        case 'bottles': {
          // Close-up straight onto the twin stealth stainless-steel water bottles on Atlas rear stays
          outTarget.set(b.x + cosH * -0.58, 0.56, b.z + sinH * -0.58);
          outPos.set(
            b.x + cosH * -1.16 + rx * 1.28,
            0.88,
            b.z + sinH * -1.16 + rz * 1.28
          );
          break;
        }
        case 'handlebar': {
          // Close-up onto quill-stem steering actuator, brass bell, rod brake levers, OLED & E-stop
          outTarget.set(b.x + cosH * 0.34, 0.96, b.z + sinH * 0.34);
          outPos.set(
            b.x - cosH * 0.32 + rx * 0.08,
            1.42,
            b.z - sinH * 0.32 + rz * 0.08
          );
          break;
        }
        case 'profile': {
          // Crisp right-side profile showing full ATLAS chaincase, double top tubes, rod brakes, white tail & stays!
          outTarget.set(b.x + cosH * -0.02, 0.62, b.z + sinH * -0.02);
          outPos.set(b.x + rx * 2.55 + cosH * 0.06, 0.88, b.z + rz * 2.55 + sinH * 0.06);
          break;
        }
        case 'overhead': {
          outTarget.set(b.x + cosH * 1.6, 0, b.z + sinH * 1.6);
          outPos.set(b.x - cosH * 1.2, 16.5, b.z - sinH * 1.2 + 0.01);
          break;
        }
        case 'chase':
        default: {
          outTarget.set(b.x + cosH * 1.45, 0.76, b.z + sinH * 1.45);
          outPos.set(
            b.x - cosH * 3.35 + rx * 2.15,
            1.75,
            b.z - sinH * 3.35 + rz * 2.15
          );
          break;
        }
      }
    };

    syncSceneFromWorld();
    oled.update(worldRef.current.bike);
    computePresetCamera(camera.position, controls.target);
    controls.update();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const applyTheme = () => {
      const dark = isDarkRef.current;
      scene.background = (dark ? bgDark : bgLight).clone();
      hemiLight.intensity = dark ? 0.92 : 1.38;
      keyLight.intensity = dark ? 2.35 : 2.55;
      rimLight.intensity = dark ? 1.05 : 0.62;
      gridMat.uniforms.uBaseColor.value.setHex(dark ? 0x10151c : 0xe4e9ef);
      gridMat.uniforms.uMinorColor.value.setHex(dark ? 0x1f2b38 : 0xc6d0dc);
      gridMat.uniforms.uMajorColor.value.setHex(dark ? 0x33475c : 0x9aa9ba);
      gridMat.uniforms.uFogColor.value.setHex(dark ? 0x0d1218 : 0xe2e7ee);
      gridMat.uniforms.uAxisXColor.value.setHex(dark ? 0x475569 : 0x64748b);
      shadowCatcherMat.opacity = dark ? 0.28 : 0.16;
      themeDirtyRef.current = false;
    };
    applyTheme();

    const onLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onLost, false);

    const resizeObs = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 200);
      const h = Math.max(container.clientHeight, 150);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    let disposed = false;
    let frameId = 0;
    let lastNow = performance.now();
    let lastHudPush = 0;
    let lastOledPush = 0;
    let lastAlarm = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 85);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      if (themeDirtyRef.current) applyTheme();

      const targetReveal = revealRef.current ? 1 : 0;
      revealBlend += (targetReveal - revealBlend) * (1 - Math.exp(-8.5 * dt));

      const pending = pendingImpulseRef.current;
      const disturbanceTorqueNs = pending.rollTorqueNs;
      const tamperPush = pending.tamper;
      pending.rollTorqueNs = undefined;
      pending.tamper = undefined;

      stepSimulation(worldRef.current, {
        dt,
        disturbanceTorqueNs,
        tamperPush,
        riderInput: riderInputRef.current,
      });
      syncSceneFromWorld();
      updateCvFrame();

      if (userTransitionActiveRef.current) {
        computePresetCamera(_desiredCamPos, _desiredTarget);
        const k = presetRef.current === 'bottles' || presetRef.current === 'handlebar' || presetRef.current === 'profile' ? 7.5 : 4.2;
        const alpha = 1 - Math.exp(-k * dt);
        camera.position.lerp(_desiredCamPos, alpha);
        controls.target.lerp(_desiredTarget, alpha);
      } else {
        _vecA.set(worldRef.current.bike.x, 0.68, worldRef.current.bike.z);
        _vecB.subVectors(_vecA, controls.target);
        controls.target.addScaledVector(_vecB, 1 - Math.exp(-2.8 * dt));
      }
      controls.update();

      renderer.render(scene, camera);

      if (now - lastOledPush > 200) {
        lastOledPush = now;
        oled.update(worldRef.current.bike);
      }

      if (now - lastHudPush > 120) {
        lastHudPush = now;
        const w = worldRef.current;
        const b = w.bike;
        onTelemetryRef.current(
          { ...b, physics: { ...b.physics } },
          w.waypoints.length,
          w.rider.autoMode,
          w.obstacles.length
        );
        if (b.theftAlarm && !lastAlarm) {
          onAutoAlarmRef.current?.();
        }
        lastAlarm = b.theftAlarm;
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      atlasRig.dispose();
      oled.dispose();
      riderRig.dispose();
      for (const entry of obstacleMeshes.values()) entry.dispose();
      obstacleMeshes.clear();
      textures.dispose();
      gridGeo.dispose();
      gridMat.dispose();
      shadowCatcherGeo.dispose();
      shadowCatcherMat.dispose();
      geofenceGeo.dispose();
      geofenceMat.dispose();
      wpGeo.dispose();
      wpMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="digital-twin-canvas"
      className="w-full h-full relative outline-none"
      aria-label="3D Old Atlas Autonomous Bicycle Physics Digital Twin"
    />
  );
};
