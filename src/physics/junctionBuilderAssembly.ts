import * as THREE from 'three';
import {
  createDepletionBarrierMaterial,
  type ProceduralTextureSet,
} from './semiconductorMaterials';

export type JunctionFocusProcess =
  | 'all'
  | 'diffusion'
  | 'depletion'
  | 'drift';

export interface JunctionBuilderState {
  hasP: boolean;
  hasN: boolean;
  joined: boolean;
  focus: JunctionFocusProcess;
}

export interface JunctionBuilderController {
  root: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    state: JunctionBuilderState
  ) => void;
  dispose: () => void;
}

const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _mat4 = new THREE.Matrix4();

interface MobileCarrier {
  x: number;
  y: number;
  z: number;
  vx: number;
  phase: number;
}

export function buildJunctionBuilderAssembly(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): JunctionBuilderController {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();

  // --- Ground Contact Shadow ---
  const shadowGeo = track(new THREE.PlaneGeometry(8.6, 5.4));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.004;
  root.add(shadowPlane);

  // --- 1. Blank Optical Laboratory Bench (Always Visible) ---
  const benchBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x151e2f,
      roughness: 0.78,
      metalness: 0.14,
      bumpMap: textures.waferGridBump,
      bumpScale: 0.015,
    })
  );
  const railMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2a364d,
      roughness: 0.36,
      metalness: 0.84,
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

  const stageShape = new THREE.Shape();
  const bw = 3.2;
  const bd = 1.55;
  const ch = 0.25;
  stageShape.moveTo(-bw + ch, -bd);
  stageShape.lineTo(bw - ch, -bd);
  stageShape.lineTo(bw, -bd + ch);
  stageShape.lineTo(bw, bd - ch);
  stageShape.lineTo(bw - ch, bd);
  stageShape.lineTo(-bw + ch, bd);
  stageShape.lineTo(-bw, bd - ch);
  stageShape.lineTo(-bw, -bd + ch);
  stageShape.closePath();

  const stageGeo = track(
    new THREE.ExtrudeGeometry(stageShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    })
  );
  stageGeo.rotateX(-Math.PI / 2);
  stageGeo.translate(0, 0.04, 0);
  const stageMesh = new THREE.Mesh(stageGeo, benchBaseMat);
  stageMesh.receiveShadow = true;
  stageMesh.castShadow = true;
  root.add(stageMesh);

  const railGeo = track(new THREE.BoxGeometry(5.6, 0.1, 0.22));
  const frontRail = new THREE.Mesh(railGeo, railMat);
  frontRail.position.set(0, 0.25, 0.98);
  const backRail = new THREE.Mesh(railGeo, railMat);
  backRail.position.set(0, 0.25, -0.98);
  root.add(frontRail, backRail);

  // Center junction alignment markers on rails
  const markerGeo = track(new THREE.BoxGeometry(0.08, 0.13, 0.26));
  const fMark = new THREE.Mesh(markerGeo, goldMat);
  fMark.position.set(0, 0.26, 0.98);
  const bMark = new THREE.Mesh(markerGeo, goldMat);
  bMark.position.set(0, 0.26, -0.98);
  root.add(fMark, bMark);

  // --- Shared Slab & Carrier Geometries ---
  const slabGeo = track(new THREE.BoxGeometry(1.92, 1.36, 1.46));
  const slabEdgesGeo = track(new THREE.EdgesGeometry(slabGeo, 20));
  const ionGeo = track(new THREE.OctahedronGeometry(0.082, 0));
  const elecGeo = track(new THREE.SphereGeometry(0.056, 14, 14));
  const holeGeo = track(new THREE.TorusGeometry(0.055, 0.019, 10, 20));

  // --- 2. P-Type Semiconductor Slab (Starts hidden off-stage until hasP = true) ---
  const pGroup = new THREE.Group();
  pGroup.position.set(-4.6, 1.04, 0);
  pGroup.scale.setScalar(0.001);
  pGroup.visible = false;
  root.add(pGroup);

  const pCrystalMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfb923c,
      roughness: 0.1,
      metalness: 0.04,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 0.88,
      ior: 1.75,
      thickness: 1.1,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );
  const pShell = new THREE.Mesh(slabGeo, pCrystalMat);
  pShell.renderOrder = 2;
  pShell.castShadow = true;
  pGroup.add(pShell);

  pGroup.add(
    new THREE.LineSegments(
      slabEdgesGeo,
      track(
        new THREE.LineBasicMaterial({
          color: 0xfdba74,
          transparent: true,
          opacity: 0.45,
        })
      )
    )
  );

  // Fixed Negative Acceptor Ions (−) inside P-Type (3x2x2 = 12 ions)
  const negIonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.5,
    })
  );
  const negIonsInstanced = new THREE.InstancedMesh(ionGeo, negIonMat, 12);
  let ionIdx = 0;
  for (const ix of [-0.62, 0, 0.62]) {
    for (const iy of [-0.32, 0.32]) {
      for (const iz of [-0.36, 0.36]) {
        _vec3.set(ix, iy, iz);
        _quat.identity();
        _scale.setScalar(1);
        _mat4.compose(_vec3, _quat, _scale);
        negIonsInstanced.setMatrixAt(ionIdx++, _mat4);
      }
    }
  }
  negIonsInstanced.instanceMatrix.needsUpdate = true;
  pGroup.add(negIonsInstanced);

  // --- 3. N-Type Semiconductor Slab (Starts hidden off-stage until hasN = true) ---
  const nGroup = new THREE.Group();
  nGroup.position.set(4.6, 1.04, 0);
  nGroup.scale.setScalar(0.001);
  nGroup.visible = false;
  root.add(nGroup);

  const nCrystalMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      metalness: 0.04,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 0.88,
      ior: 1.85,
      thickness: 1.1,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );
  const nShell = new THREE.Mesh(slabGeo, nCrystalMat);
  nShell.renderOrder = 2;
  nShell.castShadow = true;
  nGroup.add(nShell);

  nGroup.add(
    new THREE.LineSegments(
      slabEdgesGeo,
      track(
        new THREE.LineBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.45,
        })
      )
    )
  );

  // Fixed Positive Donor Ions (+) inside N-Type (3x2x2 = 12 ions)
  const posIonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x065f46,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.5,
    })
  );
  const posIonsInstanced = new THREE.InstancedMesh(ionGeo, posIonMat, 12);
  ionIdx = 0;
  for (const ix of [-0.62, 0, 0.62]) {
    for (const iy of [-0.32, 0.32]) {
      for (const iz of [-0.36, 0.36]) {
        _vec3.set(ix, iy, iz);
        _quat.identity();
        _scale.setScalar(1);
        _mat4.compose(_vec3, _quat, _scale);
        posIonsInstanced.setMatrixAt(ionIdx++, _mat4);
      }
    }
  }
  posIonsInstanced.instanceMatrix.needsUpdate = true;
  nGroup.add(posIonsInstanced);

  // --- 4. Mobile Majority Holes (h⁺) & Majority Electrons (e⁻) ---
  const MAJORITY_COUNT = 22;
  const holeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfdba74,
      emissive: 0xf97316,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    })
  );
  const elecMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    })
  );

  const holesInstanced = new THREE.InstancedMesh(
    holeGeo,
    holeMat,
    MAJORITY_COUNT
  );
  const electronsInstanced = new THREE.InstancedMesh(
    elecGeo,
    elecMat,
    MAJORITY_COUNT
  );
  holesInstanced.frustumCulled = false;
  electronsInstanced.frustumCulled = false;
  root.add(holesInstanced, electronsInstanced);

  const holeParticles: MobileCarrier[] = Array.from(
    { length: MAJORITY_COUNT },
    (_, i) => ({
      x: -0.2 - ((i * 0.29) % 1.45),
      y: 0.56 + ((i * 0.23) % 0.96),
      z: -0.52 + ((i * 0.37) % 1.04),
      vx: 0.38 + (i % 4) * 0.11,
      phase: i * 0.73,
    })
  );
  const elecParticles: MobileCarrier[] = Array.from(
    { length: MAJORITY_COUNT },
    (_, i) => ({
      x: 0.2 + ((i * 0.31) % 1.45),
      y: 0.56 + ((i * 0.27) % 0.96),
      z: -0.52 + ((i * 0.41) % 1.04),
      vx: 0.42 + (i % 4) * 0.12,
      phase: i * 0.67,
    })
  );

  // --- 5. Depletion Region, Built-In Electric Field Arrows, & Recombination Rings ---
  const depletionGroup = new THREE.Group();
  depletionGroup.position.set(0, 1.04, 0);
  depletionGroup.visible = false;
  root.add(depletionGroup);

  const { material: barrierMat, uniforms: barrierUniforms } =
    createDepletionBarrierMaterial();
  track(barrierMat);

  const barrierGeo = track(new THREE.BoxGeometry(1, 1.4, 1.5, 4, 14, 14));
  const barrierSlab = new THREE.Mesh(barrierGeo, barrierMat);
  barrierSlab.renderOrder = 1;
  depletionGroup.add(barrierSlab);

  // Built-in Electric Field Vector Arrows (pointing N -> P, i.e., -X direction)
  const eFieldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.9,
      roughness: 0.22,
    })
  );
  const shaftGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 10));
  const tipGeo = track(new THREE.ConeGeometry(0.062, 0.16, 12));
  const eFieldArrows: THREE.Group[] = [];
  for (const [ay, az] of [
    [0.34, 0.48],
    [-0.34, 0.48],
    [0.34, -0.48],
    [-0.34, -0.48],
  ] as Array<[number, number]>) {
    const arrow = new THREE.Group();
    const shaft = new THREE.Mesh(shaftGeo, eFieldMat);
    shaft.rotation.z = Math.PI / 2;
    const tip = new THREE.Mesh(tipGeo, eFieldMat);
    tip.rotation.z = Math.PI / 2;
    tip.position.x = -0.32;
    arrow.add(shaft, tip);
    arrow.position.set(0.08, ay, az);
    depletionGroup.add(arrow);
    eFieldArrows.push(arrow);
  }

  // Recombination flash rings at junction plane x = 0
  const recombGeo = track(new THREE.TorusGeometry(0.14, 0.014, 8, 24));
  const recombMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
    })
  );
  const recombRings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(recombGeo, recombMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(0, -0.35 + i * 0.24, (i - 1.5) * 0.26);
    depletionGroup.add(ring);
    recombRings.push(ring);
  }

  // --- 6. Diffusion & Drift Current Indicator Arrows + Minority Drift Carriers ---
  const flowIndicatorsGroup = new THREE.Group();
  flowIndicatorsGroup.visible = false;
  root.add(flowIndicatorsGroup);

  // Diffusion Current Arrow (top: Holes P->N and Electrons N->P across junction)
  const diffMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    })
  );
  const diffArrowHole = new THREE.Group();
  const dShaft1 = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.024, 0.024, 1.05, 10)),
    diffMat
  );
  dShaft1.rotation.z = Math.PI / 2;
  const dTip1 = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.072, 0.2, 12)),
    diffMat
  );
  dTip1.rotation.z = -Math.PI / 2;
  dTip1.position.x = 0.58;
  diffArrowHole.add(dShaft1, dTip1);
  diffArrowHole.position.set(0, 2.02, 0.35);
  flowIndicatorsGroup.add(diffArrowHole);

  const diffArrowElec = new THREE.Group();
  const dShaft2 = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.024, 0.024, 1.05, 10)),
    diffMat
  );
  dShaft2.rotation.z = Math.PI / 2;
  const dTip2 = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.072, 0.2, 12)),
    diffMat
  );
  dTip2.rotation.z = Math.PI / 2;
  dTip2.position.x = -0.58;
  diffArrowElec.add(dShaft2, dTip2);
  diffArrowElec.position.set(0, 2.02, -0.35);
  flowIndicatorsGroup.add(diffArrowElec);

  // Drift Current Arrow (violet-magenta, opposing diffusion under E-field)
  const driftMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    })
  );
  const driftArrowGroup = new THREE.Group();
  const drShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.024, 0.024, 0.95, 10)),
    driftMat
  );
  drShaft.rotation.z = Math.PI / 2;
  const drTip = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.072, 0.2, 12)),
    driftMat
  );
  drTip.rotation.z = Math.PI / 2;
  drTip.position.x = -0.54;
  driftArrowGroup.add(drShaft, drTip);
  driftArrowGroup.position.set(0, 2.34, 0);
  flowIndicatorsGroup.add(driftArrowGroup);

  // Minority Drift Carriers swept by Electric Field (4 minority e⁻ P->N, 4 minority h⁺ N->P)
  const DRIFT_COUNT = 8;
  const minorityDriftElecMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    })
  );
  const driftElectronsMesh = new THREE.InstancedMesh(
    elecGeo,
    minorityDriftElecMat,
    DRIFT_COUNT
  );
  driftElectronsMesh.frustumCulled = false;
  flowIndicatorsGroup.add(driftElectronsMesh);

  // Smooth damped animation states
  let pPresence = 0;
  let nPresence = 0;
  let joinProgress = 0;
  let depletionGrowth = 0;

  const update = (
    dt: number,
    elapsed: number,
    state: JunctionBuilderState
  ) => {
    const safeDt = Math.min(dt, 0.05);

    pPresence = THREE.MathUtils.damp(
      pPresence,
      state.hasP ? 1 : 0,
      7.5,
      safeDt
    );
    nPresence = THREE.MathUtils.damp(
      nPresence,
      state.hasN ? 1 : 0,
      7.5,
      safeDt
    );
    joinProgress = THREE.MathUtils.damp(
      joinProgress,
      state.joined ? 1 : 0,
      5.0,
      safeDt
    );

    const targetDepletion = state.joined && joinProgress > 0.72 ? 1 : 0;
    depletionGrowth = THREE.MathUtils.damp(
      depletionGrowth,
      targetDepletion,
      2.6,
      safeDt
    );

    // Position and visibility of P-Type slab
    pGroup.visible = pPresence > 0.02;
    const pRestX = THREE.MathUtils.lerp(-1.55, -0.965, joinProgress);
    pGroup.position.x = THREE.MathUtils.lerp(-4.2, pRestX, pPresence);
    pGroup.scale.setScalar(Math.max(0.001, pPresence));

    // Position and visibility of N-Type slab
    nGroup.visible = nPresence > 0.02;
    const nRestX = THREE.MathUtils.lerp(1.55, 0.965, joinProgress);
    nGroup.position.x = THREE.MathUtils.lerp(4.2, nRestX, nPresence);
    nGroup.scale.setScalar(Math.max(0.001, nPresence));

    // Update Majority Holes (P-side; diffuse across junction when joined)
    holesInstanced.visible = pPresence > 0.05;
    for (let i = 0; i < MAJORITY_COUNT; i++) {
      const hp = holeParticles[i];
      if (state.joined && joinProgress > 0.75) {
        // Majority holes diffuse rightward across x = 0 toward N-side & recombine
        const isDiffusing = i % 3 === 0;
        if (isDiffusing) {
          hp.x += hp.vx * 1.15 * safeDt;
          if (hp.x > 0.55) hp.x = -1.65;
        } else {
          // Stay outside the growing depletion zone on P-side
          const minBound = -0.35 * depletionGrowth - 0.12;
          hp.x += Math.sin(elapsed * 1.8 + hp.phase) * 0.25 * safeDt;
          hp.x = THREE.MathUtils.clamp(hp.x, -1.75, minBound);
        }
      } else {
        hp.x += Math.sin(elapsed * 1.8 + hp.phase) * 0.25 * safeDt;
        hp.x = THREE.MathUtils.clamp(hp.x, -0.82, 0.82);
      }

      const worldX = state.joined && joinProgress > 0.75 && i % 3 === 0
        ? hp.x
        : pGroup.position.x + (state.joined ? hp.x * 0.5 + 0.1 : hp.x * 0.85);
      _vec3.set(
        THREE.MathUtils.clamp(
          state.joined ? hp.x : pGroup.position.x + Math.sin(elapsed * 1.5 + hp.phase) * 0.65,
          -1.85 + (1 - joinProgress) * -2.8,
          1.75
        ),
        hp.y + Math.cos(elapsed * 2.1 + hp.phase) * 0.04,
        hp.z + Math.sin(elapsed * 1.9 + hp.phase) * 0.04
      );
      void worldX;
      _quat.setFromEuler(new THREE.Euler(elapsed + hp.phase, elapsed * 0.9, 0));
      _scale.setScalar(pPresence);
      _mat4.compose(_vec3, _quat, _scale);
      holesInstanced.setMatrixAt(i, _mat4);
    }
    holesInstanced.instanceMatrix.needsUpdate = true;

    // Update Majority Electrons (N-side; diffuse leftward across junction when joined)
    electronsInstanced.visible = nPresence > 0.05;
    for (let i = 0; i < MAJORITY_COUNT; i++) {
      const ep = elecParticles[i];
      if (state.joined && joinProgress > 0.75) {
        const isDiffusing = i % 3 === 0;
        if (isDiffusing) {
          ep.x -= ep.vx * 1.2 * safeDt;
          if (ep.x < -0.55) ep.x = 1.65;
        } else {
          const maxBound = 0.35 * depletionGrowth + 0.12;
          ep.x += Math.cos(elapsed * 1.8 + ep.phase) * 0.25 * safeDt;
          ep.x = THREE.MathUtils.clamp(ep.x, maxBound, 1.75);
        }
      } else {
        ep.x += Math.cos(elapsed * 1.8 + ep.phase) * 0.25 * safeDt;
        ep.x = THREE.MathUtils.clamp(ep.x, -0.82, 0.82);
      }

      _vec3.set(
        THREE.MathUtils.clamp(
          state.joined ? ep.x : nGroup.position.x + Math.cos(elapsed * 1.5 + ep.phase) * 0.65,
          -1.75,
          1.85 + (1 - joinProgress) * 2.8
        ),
        ep.y + Math.sin(elapsed * 2.3 + ep.phase) * 0.04,
        ep.z + Math.cos(elapsed * 2.0 + ep.phase) * 0.04
      );
      _quat.identity();
      _scale.setScalar(nPresence);
      _mat4.compose(_vec3, _quat, _scale);
      electronsInstanced.setMatrixAt(i, _mat4);
    }
    electronsInstanced.instanceMatrix.needsUpdate = true;

    // Depletion Region & Electric Field Arrows
    depletionGroup.visible = depletionGrowth > 0.03;
    barrierSlab.scale.x = Math.max(0.04, depletionGrowth * 0.92);
    barrierUniforms.uTime.value = elapsed;
    barrierUniforms.uBiasStrength.value =
      state.focus === 'depletion' ? 1.0 : 0.65;
    barrierUniforms.uModeColor.value.setHex(
      state.focus === 'depletion' ? 0x22d3ee : 0x38bdf8
    );

    const eArrowScale =
      depletionGrowth * (state.focus === 'depletion' ? 1.25 : 0.95);
    eFieldArrows.forEach((arrow, idx) => {
      arrow.scale.setScalar(Math.max(0.001, eArrowScale));
      arrow.position.x = 0.08 + Math.sin(elapsed * 2.5 + idx) * 0.025;
    });

    // Recombination photon pulses at x = 0 during initial/active diffusion
    recombMat.opacity =
      depletionGrowth *
      (state.focus === 'drift' ? 0.15 : 0.55);
    recombRings.forEach((ring, idx) => {
      const cyc = (elapsed * 0.95 + idx * 0.25) % 1;
      ring.scale.setScalar(0.35 + cyc * 1.5);
    });

    // Diffusion & Drift Flow Arrows + Minority Drift Carriers
    flowIndicatorsGroup.visible = depletionGrowth > 0.25;
    const showDiff =
      state.focus === 'all' || state.focus === 'diffusion';
    const showDrift =
      state.focus === 'all' || state.focus === 'drift';

    diffArrowHole.visible = showDiff;
    diffArrowElec.visible = showDiff;
    diffArrowHole.position.x = Math.sin(elapsed * 3.0) * 0.14;
    diffArrowElec.position.x = -Math.sin(elapsed * 3.0) * 0.14;

    driftArrowGroup.visible = showDrift;
    driftArrowGroup.position.x = -Math.sin(elapsed * 2.8) * 0.12;

    driftElectronsMesh.visible = showDrift;
    for (let i = 0; i < DRIFT_COUNT; i++) {
      const isMinorityElectron = i < DRIFT_COUNT / 2;
      const cyc = (elapsed * 0.65 + (i % 4) * 0.25) % 1;
      // Minority e- swept P->N (-X to +X); Minority h+ swept N->P (+X to -X)
      const dx = isMinorityElectron
        ? THREE.MathUtils.lerp(-0.95, 0.95, cyc)
        : THREE.MathUtils.lerp(0.95, -0.95, cyc);
      _vec3.set(
        dx,
        0.72 + (i % 4) * 0.22,
        isMinorityElectron ? 0.32 : -0.32
      );
      _quat.identity();
      _scale.setScalar(showDrift ? depletionGrowth : 0.0001);
      _mat4.compose(_vec3, _quat, _scale);
      driftElectronsMesh.setMatrixAt(i, _mat4);
    }
    driftElectronsMesh.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { root, update, dispose };
}
