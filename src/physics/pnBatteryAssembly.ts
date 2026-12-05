import * as THREE from 'three';
import {
  createDepletionBarrierMaterial,
  type ProceduralTextureSet,
} from './semiconductorMaterials';

export type BatteryBiasMode = 'forward' | 'reverse' | 'open';

export interface PnBatteryAssemblyController {
  root: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    mode: BatteryBiasMode,
    voltage: number
  ) => void;
  dispose: () => void;
}

const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _mat4 = new THREE.Matrix4();

interface CarrierParticle {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
}

export function buildPnBatteryAssembly(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): PnBatteryAssemblyController {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();

  // --- Shared PBR Materials ---
  const boardMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x131c2e,
      roughness: 0.8,
      metalness: 0.1,
      bumpMap: textures.waferGridBump,
      bumpScale: 0.015,
    })
  );

  const metalFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2b364c,
      roughness: 0.35,
      metalness: 0.85,
      roughnessMap: textures.brushedMetalRoughness,
    })
  );

  const goldMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4c152,
      roughness: 0.18,
      metalness: 0.96,
      anisotropy: 0.8,
      roughnessMap: textures.brushedMetalRoughness,
    })
  );

  const copperWireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97746,
      roughness: 0.25,
      metalness: 0.92,
    })
  );

  const pCrystalMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfb923c,
      roughness: 0.1,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.7,
      transparent: true,
      opacity: isSoftwareGl ? 0.38 : 0.88,
      ior: 1.75,
      thickness: 1.1,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );

  const nCrystalMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.7,
      transparent: true,
      opacity: isSoftwareGl ? 0.38 : 0.88,
      ior: 1.85,
      thickness: 1.1,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );

  const { material: barrierMat, uniforms: barrierUniforms } =
    createDepletionBarrierMaterial();
  track(barrierMat);

  // --- 0. Ground Contact Shadow ---
  const shadowGeo = track(new THREE.PlaneGeometry(9.0, 6.2));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    })
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.004;
  root.add(shadowPlane);

  // --- 1. Circuit Test Board Base (y = 0 grounded) ---
  const boardShape = new THREE.Shape();
  const bw = 3.5;
  const bd = 2.05;
  const ch = 0.25;
  boardShape.moveTo(-bw + ch, -bd);
  boardShape.lineTo(bw - ch, -bd);
  boardShape.lineTo(bw, -bd + ch);
  boardShape.lineTo(bw, bd - ch);
  boardShape.lineTo(bw - ch, bd);
  boardShape.lineTo(-bw + ch, bd);
  boardShape.lineTo(-bw, bd - ch);
  boardShape.lineTo(-bw, -bd + ch);
  boardShape.closePath();

  const boardGeo = track(
    new THREE.ExtrudeGeometry(boardShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    })
  );
  boardGeo.rotateX(-Math.PI / 2);
  boardGeo.translate(0, 0.04, 0);
  const boardMesh = new THREE.Mesh(boardGeo, boardMat);
  boardMesh.receiveShadow = true;
  boardMesh.castShadow = true;
  root.add(boardMesh);

  // --- 2. Rear P-N Junction Diode Crystal (z = -0.78) ---
  const diodeGroup = new THREE.Group();
  diodeGroup.position.set(0, 1.06, -0.78);
  root.add(diodeGroup);

  const slabGeo = track(new THREE.BoxGeometry(1.92, 1.26, 1.16));
  const pBlock = new THREE.Mesh(slabGeo, pCrystalMat);
  pBlock.position.set(-0.98, 0, 0);
  pBlock.renderOrder = 2;
  pBlock.castShadow = true;
  diodeGroup.add(pBlock);

  const nBlock = new THREE.Mesh(slabGeo, nCrystalMat);
  nBlock.position.set(0.98, 0, 0);
  nBlock.renderOrder = 2;
  nBlock.castShadow = true;
  diodeGroup.add(nBlock);

  const edgesGeo = track(new THREE.EdgesGeometry(slabGeo, 20));
  const pEdges = new THREE.LineSegments(
    edgesGeo,
    track(
      new THREE.LineBasicMaterial({
        color: 0xfdba74,
        transparent: true,
        opacity: 0.45,
      })
    )
  );
  pEdges.position.copy(pBlock.position);
  diodeGroup.add(pEdges);

  const nEdges = new THREE.LineSegments(
    edgesGeo,
    track(
      new THREE.LineBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.45,
      })
    )
  );
  nEdges.position.copy(nBlock.position);
  diodeGroup.add(nEdges);

  // Ohmic Gold End Electrodes
  const electrodePadGeo = track(new THREE.BoxGeometry(0.14, 1.32, 1.22));
  const pElec = new THREE.Mesh(electrodePadGeo, goldMat);
  pElec.position.set(-2.01, 0, 0);
  pElec.castShadow = true;
  diodeGroup.add(pElec);

  const nElec = new THREE.Mesh(electrodePadGeo, goldMat);
  nElec.position.set(2.01, 0, 0);
  nElec.castShadow = true;
  diodeGroup.add(nElec);

  // Depletion Region Barrier Slab + Electric Field Arrows
  const barrierGeo = track(new THREE.BoxGeometry(1, 1.28, 1.2, 4, 14, 14));
  const barrierMesh = new THREE.Mesh(barrierGeo, barrierMat);
  barrierMesh.renderOrder = 1;
  diodeGroup.add(barrierMesh);

  const arrowShaftGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 0.45, 10));
  const arrowTipGeo = track(new THREE.ConeGeometry(0.055, 0.14, 12));
  const eFieldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    })
  );
  const eArrows: THREE.Group[] = [];
  for (const ay of [-0.32, 0.32]) {
    const arrow = new THREE.Group();
    const s = new THREE.Mesh(arrowShaftGeo, eFieldMat);
    s.rotation.z = Math.PI / 2;
    const tip = new THREE.Mesh(arrowTipGeo, eFieldMat);
    tip.rotation.z = Math.PI / 2;
    tip.position.x = -0.28;
    arrow.add(s, tip);
    arrow.position.set(0.06, ay, 0.63);
    diodeGroup.add(arrow);
    eArrows.push(arrow);
  }

  // Internal P-N Charge Carriers (Electrons & Holes)
  const CARRIER_COUNT = 34;
  const electronGeo = track(new THREE.SphereGeometry(0.052, 12, 12));
  const holeGeo = track(new THREE.TorusGeometry(0.048, 0.017, 10, 18));
  const elecMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    })
  );
  const holeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfdba74,
      emissive: 0xf97316,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    })
  );
  const electronsMesh = new THREE.InstancedMesh(
    electronGeo,
    elecMat,
    CARRIER_COUNT
  );
  const holesMesh = new THREE.InstancedMesh(holeGeo, holeMat, CARRIER_COUNT);
  electronsMesh.frustumCulled = false;
  holesMesh.frustumCulled = false;
  diodeGroup.add(electronsMesh, holesMesh);

  const eStates: CarrierParticle[] = [];
  const hStates: CarrierParticle[] = [];
  for (let i = 0; i < CARRIER_COUNT; i++) {
    eStates.push({
      x: 0.35 + ((i * 0.31) % 1.48),
      y: -0.45 + ((i * 0.27) % 0.9),
      z: -0.42 + ((i * 0.37) % 0.84),
      speed: 0.55 + (i % 4) * 0.15,
      phase: i * 0.61,
    });
    hStates.push({
      x: -0.35 - ((i * 0.33) % 1.48),
      y: -0.45 + ((i * 0.29) % 0.9),
      z: -0.42 + ((i * 0.35) % 0.84),
      speed: 0.5 + (i % 4) * 0.14,
      phase: i * 0.72,
    });
  }

  // --- 3. Foreground 3D DC Battery Pack & Cradle (z = +1.02) ---
  const cradleGroup = new THREE.Group();
  cradleGroup.position.set(-0.35, 0.26, 1.02);
  root.add(cradleGroup);

  const cradleBaseGeo = track(new THREE.BoxGeometry(2.36, 0.14, 0.92));
  const cradleBase = new THREE.Mesh(cradleBaseGeo, metalFrameMat);
  cradleBase.position.y = 0.07;
  cradleBase.castShadow = true;
  cradleBase.receiveShadow = true;
  cradleGroup.add(cradleBase);

  const clipGeo = track(new THREE.BoxGeometry(0.1, 0.52, 0.56));
  const leftClip = new THREE.Mesh(clipGeo, goldMat);
  leftClip.position.set(-1.12, 0.36, 0);
  leftClip.castShadow = true;
  cradleGroup.add(leftClip);

  const rightClip = new THREE.Mesh(clipGeo, goldMat);
  rightClip.position.set(1.12, 0.36, 0);
  rightClip.castShadow = true;
  cradleGroup.add(rightClip);

  // Rotating Cylindrical Battery Cell (rotates around Y to swap + / - polarity!)
  const batteryPivot = new THREE.Group();
  batteryPivot.position.set(0, 0.48, 0);
  cradleGroup.add(batteryPivot);

  const cellBodyGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 1.66, 32));
  cellBodyGeo.rotateZ(Math.PI / 2);
  const cellBodyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.55,
    })
  );
  const cellBody = new THREE.Mesh(cellBodyGeo, cellBodyMat);
  cellBody.castShadow = true;
  batteryPivot.add(cellBody);

  // Positive (+) Terminal Cap (Left side at rotation.y = 0 -> Forward Bias!)
  const posBandGeo = track(new THREE.CylinderGeometry(0.33, 0.33, 0.42, 32));
  posBandGeo.rotateZ(Math.PI / 2);
  const posBandMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x92400e,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.85,
    })
  );
  const posBand = new THREE.Mesh(posBandGeo, posBandMat);
  posBand.position.x = -0.64;
  batteryPivot.add(posBand);

  const posNibGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 20));
  posNibGeo.rotateZ(Math.PI / 2);
  const posNib = new THREE.Mesh(posNibGeo, copperWireMat);
  posNib.position.x = -0.96;
  batteryPivot.add(posNib);

  // Plus (+) Cross Emboss on top of Positive Band
  const plusBarGeo = track(new THREE.BoxGeometry(0.06, 0.03, 0.22));
  const plusMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.6,
    })
  );
  const plusBarH = new THREE.Mesh(plusBarGeo, plusMat);
  plusBarH.position.set(-0.64, 0.34, 0);
  const plusBarV = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.22, 0.03, 0.06)),
    plusMat
  );
  plusBarV.position.set(-0.64, 0.34, 0);
  batteryPivot.add(plusBarH, plusBarV);

  // Negative (-) Terminal Cap (Right side at rotation.y = 0)
  const negBandGeo = track(new THREE.CylinderGeometry(0.326, 0.326, 0.36, 32));
  negBandGeo.rotateZ(Math.PI / 2);
  const negBandMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.3,
      roughness: 0.28,
      metalness: 0.82,
    })
  );
  const negBand = new THREE.Mesh(negBandGeo, negBandMat);
  negBand.position.x = 0.67;
  batteryPivot.add(negBand);

  const minusBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.06, 0.03, 0.22)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.6,
      })
    )
  );
  minusBar.position.set(0.67, 0.335, 0);
  batteryPivot.add(minusBar);

  // --- 4. Knife Switch Assembly (Front-Right x = 1.85, z = 1.02) ---
  const switchGroup = new THREE.Group();
  switchGroup.position.set(1.85, 0.26, 1.02);
  root.add(switchGroup);

  const switchBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.95, 0.14, 0.62)),
    metalFrameMat
  );
  switchBase.position.y = 0.07;
  switchGroup.add(switchBase);

  const hingePost = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.08, 0.09, 0.32, 16)),
    goldMat
  );
  hingePost.position.set(-0.32, 0.26, 0);
  switchGroup.add(hingePost);

  const catchPost = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.08, 0.09, 0.32, 16)),
    goldMat
  );
  catchPost.position.set(0.32, 0.26, 0);
  switchGroup.add(catchPost);

  const knifePivot = new THREE.Group();
  knifePivot.position.set(-0.32, 0.38, 0);
  switchGroup.add(knifePivot);

  const bladeMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.72, 0.06, 0.08)),
    copperWireMat
  );
  bladeMesh.position.set(0.32, 0, 0);
  const handleKnob = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.06, 0.05, 0.24, 16)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        roughness: 0.38,
        metalness: 0.15,
      })
    )
  );
  handleKnob.rotation.z = Math.PI / 2;
  handleKnob.position.set(0.76, 0.04, 0);
  knifePivot.add(bladeMesh, handleKnob);

  // --- 5. Copper Circuit Wires (Left Loop & Right Loop) ---
  const leftWireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.47, 0.62, 1.02),
    new THREE.Vector3(-2.68, 0.42, 1.02),
    new THREE.Vector3(-2.68, 0.42, -0.78),
    new THREE.Vector3(-2.08, 1.06, -0.78),
  ]);
  const leftWireMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(leftWireCurve, 44, 0.045, 10, false)),
    copperWireMat
  );
  leftWireMesh.castShadow = true;
  root.add(leftWireMesh);

  const bridgeWireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.77, 0.62, 1.02),
    new THREE.Vector3(1.15, 0.42, 1.02),
    new THREE.Vector3(1.53, 0.42, 1.02),
  ]);
  root.add(
    new THREE.Mesh(
      track(new THREE.TubeGeometry(bridgeWireCurve, 20, 0.045, 10, false)),
      copperWireMat
    )
  );

  const rightWireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.17, 0.42, 1.02),
    new THREE.Vector3(2.74, 0.42, 1.02),
    new THREE.Vector3(2.74, 0.42, -0.78),
    new THREE.Vector3(2.08, 1.06, -0.78),
  ]);
  const rightWireMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(rightWireCurve, 44, 0.045, 10, false)),
    copperWireMat
  );
  rightWireMesh.castShadow = true;
  root.add(rightWireMesh);

  // --- 6. Animated External Wire Current Flow Pulses ---
  const PULSE_COUNT = 16;
  const pulseGeo = track(new THREE.SphereGeometry(0.072, 12, 12));
  const pulseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    })
  );
  const pulseInstanced = new THREE.InstancedMesh(
    pulseGeo,
    pulseMat,
    PULSE_COUNT
  );
  pulseInstanced.frustumCulled = false;
  root.add(pulseInstanced);

  let currentDepletionWidth = 0.56;
  let currentBatteryRotY = 0;
  let currentSwitchAngle = 0;
  let pulsePhase = 0;

  const update = (
    dt: number,
    elapsed: number,
    mode: BatteryBiasMode,
    voltage: number
  ) => {
    const safeDt = Math.min(dt, 0.05);
    const vNorm = THREE.MathUtils.clamp(voltage / 1.5, 0.25, 1.5);

    let targetWidth = 0.54;
    let targetBatteryRot = 0;
    let targetSwitch = 0; // 0 = closed, 0.68 rad = open
    let currentSpeed = 0;

    if (mode === 'forward') {
      targetWidth = Math.max(0.14, 0.34 - 0.14 * vNorm);
      targetBatteryRot = 0;
      targetSwitch = 0;
      currentSpeed = 0.55 * vNorm;
      barrierUniforms.uModeColor.value.setHex(0x34d399);
    } else if (mode === 'reverse') {
      targetWidth = Math.min(1.45, 0.85 + 0.38 * vNorm);
      targetBatteryRot = Math.PI;
      targetSwitch = 0;
      currentSpeed = 0;
      barrierUniforms.uModeColor.value.setHex(0xf43f5e);
    } else {
      targetWidth = 0.54;
      targetBatteryRot = 0;
      targetSwitch = 0.72;
      currentSpeed = 0;
      barrierUniforms.uModeColor.value.setHex(0x38bdf8);
    }

    currentDepletionWidth = THREE.MathUtils.damp(
      currentDepletionWidth,
      targetWidth,
      5.5,
      safeDt
    );
    currentBatteryRotY = THREE.MathUtils.damp(
      currentBatteryRotY,
      targetBatteryRot,
      6.0,
      safeDt
    );
    currentSwitchAngle = THREE.MathUtils.damp(
      currentSwitchAngle,
      targetSwitch,
      7.0,
      safeDt
    );

    batteryPivot.rotation.y = currentBatteryRotY;
    knifePivot.rotation.z = currentSwitchAngle;

    barrierUniforms.uTime.value = elapsed;
    barrierUniforms.uBiasStrength.value =
      mode === 'forward' ? 0.95 : mode === 'reverse' ? 0.75 : 0.4;
    barrierMesh.scale.x = currentDepletionWidth;

    eArrows.forEach((arrow, idx) => {
      const targetS =
        mode === 'forward' ? 0.5 : mode === 'reverse' ? 1.45 : 0.95;
      arrow.scale.x = THREE.MathUtils.damp(arrow.scale.x, targetS, 5.5, safeDt);
      arrow.position.x = Math.sin(elapsed * 2 + idx) * 0.025;
    });

    // Update internal P-N junction carriers
    for (let i = 0; i < CARRIER_COUNT; i++) {
      const es = eStates[i];
      if (mode === 'forward') {
        es.x -= es.speed * (1.2 + vNorm) * safeDt;
        if (es.x < -1.82) es.x = 1.85;
      } else if (mode === 'reverse') {
        const pullRight = 0.85 + (i % 4) * 0.25;
        es.x = THREE.MathUtils.damp(es.x, pullRight, 3.5, safeDt);
      } else {
        es.x += Math.sin(elapsed * 2 + es.phase) * 0.22 * safeDt;
        es.x = THREE.MathUtils.clamp(es.x, 0.28, 1.85);
      }
      _vec3.set(
        es.x,
        es.y + Math.sin(elapsed * 2.3 + es.phase) * 0.035,
        es.z + Math.cos(elapsed * 2 + es.phase) * 0.035
      );
      _quat.identity();
      _scale.setScalar(0.95);
      _mat4.compose(_vec3, _quat, _scale);
      electronsMesh.setMatrixAt(i, _mat4);

      const hs = hStates[i];
      if (mode === 'forward') {
        hs.x += hs.speed * (1.05 + vNorm * 0.9) * safeDt;
        if (hs.x > 1.82) hs.x = -1.85;
      } else if (mode === 'reverse') {
        const pullLeft = -0.85 - (i % 4) * 0.25;
        hs.x = THREE.MathUtils.damp(hs.x, pullLeft, 3.5, safeDt);
      } else {
        hs.x += Math.cos(elapsed * 1.9 + hs.phase) * 0.22 * safeDt;
        hs.x = THREE.MathUtils.clamp(hs.x, -1.85, -0.28);
      }
      _vec3.set(
        hs.x,
        hs.y + Math.cos(elapsed * 2.1 + hs.phase) * 0.035,
        hs.z + Math.sin(elapsed * 1.8 + hs.phase) * 0.035
      );
      _quat.setFromEuler(new THREE.Euler(elapsed + hs.phase, elapsed * 0.8, 0));
      _mat4.compose(_vec3, _quat, _scale);
      holesMesh.setMatrixAt(i, _mat4);
    }
    electronsMesh.instanceMatrix.needsUpdate = true;
    holesMesh.instanceMatrix.needsUpdate = true;

    // External copper wire current pulses (active only in Forward Bias)
    pulsePhase = (pulsePhase + currentSpeed * safeDt) % 1;
    const pulseVisible = mode === 'forward' ? 1 : 0.0001;
    for (let i = 0; i < PULSE_COUNT; i++) {
      const half = PULSE_COUNT / 2;
      const isLeftLoop = i < half;
      const t = ((i % half) / half + pulsePhase) % 1;
      if (isLeftLoop) {
        leftWireCurve.getPointAt(t, _vec3);
      } else {
        rightWireCurve.getPointAt(1 - t, _vec3);
      }
      _quat.identity();
      _scale.setScalar(pulseVisible);
      _mat4.compose(_vec3, _quat, _scale);
      pulseInstanced.setMatrixAt(i, _mat4);
    }
    pulseInstanced.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { root, update, dispose };
}
