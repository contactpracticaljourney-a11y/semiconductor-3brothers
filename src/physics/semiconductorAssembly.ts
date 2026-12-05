import * as THREE from 'three';
import {
  createDepletionBarrierMaterial,
  type JunctionWaveUniforms,
  type ProceduralTextureSet,
} from './semiconductorMaterials';

export type PhysicsSimulationMode =
  | 'equilibrium'
  | 'forward'
  | 'reverse'
  | 'heterojunction';

export interface SemiconductorAssemblyController {
  root: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    mode: PhysicsSimulationMode,
    explodedTarget: number
  ) => void;
  dispose: () => void;
}

// Pre-allocated scratch math objects (zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

interface CarrierState {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
  lane: number;
}

export function buildSemiconductorAssembly(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): SemiconductorAssemblyController {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();

  // --- Shared PBR Materials (varied roughness/metalness across adjacent parts) ---
  const ceramicBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x161f30,
      roughness: 0.78,
      metalness: 0.12,
      bumpMap: textures.waferGridBump,
      bumpScale: 0.015,
    })
  );

  const anodizedRailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2a364d,
      roughness: 0.36,
      metalness: 0.84,
      roughnessMap: textures.brushedMetalRoughness,
    })
  );

  const brushedGoldMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4c152,
      roughness: 0.18,
      metalness: 0.96,
      anisotropy: 0.8,
      anisotropyRotation: 0.25,
      roughnessMap: textures.brushedMetalRoughness,
    })
  );

  const copperTerminalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97746,
      roughness: 0.28,
      metalness: 0.9,
    })
  );

  const pCrystalShellMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfb923c,
      roughness: 0.1,
      metalness: 0.04,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 0.88,
      ior: 1.75,
      thickness: 1.2,
      attenuationColor: new THREE.Color(0xc2410c),
      attenuationDistance: 2.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    })
  );

  const nCrystalShellMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      metalness: 0.04,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 0.88,
      ior: 1.85,
      thickness: 1.2,
      attenuationColor: new THREE.Color(0x0369a1),
      attenuationDistance: 2.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    })
  );

  const pLatticeAtomMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.32,
      metalness: 0.55,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.35,
    })
  );

  const nLatticeAtomMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      roughness: 0.28,
      metalness: 0.62,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.35,
    })
  );

  const bondRodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.42,
      metalness: 0.72,
    })
  );

  const eFieldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.7,
      roughness: 0.25,
      metalness: 0.3,
    })
  );

  const electronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.35,
      roughness: 0.15,
      metalness: 0.2,
    })
  );

  const holeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfdba74,
      emissive: 0xf97316,
      emissiveIntensity: 1.25,
      roughness: 0.2,
      metalness: 0.2,
    })
  );

  const { material: barrierMat, uniforms: barrierUniforms }: {
    material: THREE.MeshStandardMaterial;
    uniforms: JunctionWaveUniforms;
  } = createDepletionBarrierMaterial();
  track(barrierMat);

  // --- 0. Grounded Radial Contact Shadow Plane (y = 0) ---
  const contactShadowGeo = track(new THREE.PlaneGeometry(8.6, 5.4));
  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.005;
  root.add(contactShadow);

  // --- 1. Precision Laboratory Wafer Stage (Bottom-Center Grounded at y = 0) ---
  const pedestalGroup = new THREE.Group();
  root.add(pedestalGroup);

  const baseShape = new THREE.Shape();
  const bw = 3.1;
  const bd = 1.65;
  const chamfer = 0.28;
  baseShape.moveTo(-bw + chamfer, -bd);
  baseShape.lineTo(bw - chamfer, -bd);
  baseShape.lineTo(bw, -bd + chamfer);
  baseShape.lineTo(bw, bd - chamfer);
  baseShape.lineTo(bw - chamfer, bd);
  baseShape.lineTo(-bw + chamfer, bd);
  baseShape.lineTo(-bw, bd - chamfer);
  baseShape.lineTo(-bw, -bd + chamfer);
  baseShape.closePath();

  const baseGeo = track(
    new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 3,
    })
  );
  baseGeo.rotateX(-Math.PI / 2);
  baseGeo.translate(0, 0.04, 0);
  const basePlate = new THREE.Mesh(baseGeo, ceramicBaseMat);
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  pedestalGroup.add(basePlate);

  // Anodized mounting rails on top of base plate
  const railGeo = track(new THREE.BoxGeometry(5.6, 0.12, 0.26));
  const frontRail = new THREE.Mesh(railGeo, anodizedRailMat);
  frontRail.position.set(0, 0.28, 1.08);
  frontRail.castShadow = true;
  frontRail.receiveShadow = true;
  pedestalGroup.add(frontRail);

  const backRail = new THREE.Mesh(railGeo, anodizedRailMat);
  backRail.position.set(0, 0.28, -1.08);
  backRail.castShadow = true;
  backRail.receiveShadow = true;
  pedestalGroup.add(backRail);

  // 4 LatheGeometry brass alignment & terminal posts
  const pinPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.11, 0),
    new THREE.Vector2(0.11, 0.12),
    new THREE.Vector2(0.075, 0.16),
    new THREE.Vector2(0.075, 0.34),
    new THREE.Vector2(0.12, 0.38),
    new THREE.Vector2(0.08, 0.44),
    new THREE.Vector2(0, 0.44),
  ];
  const pinGeo = track(new THREE.LatheGeometry(pinPoints, 20));
  const pinPositions: Array<[number, number]> = [
    [-2.58, -1.08],
    [-2.58, 1.08],
    [2.58, -1.08],
    [2.58, 1.08],
  ];
  for (const [px, pz] of pinPositions) {
    const pin = new THREE.Mesh(pinGeo, brushedGoldMat);
    pin.position.set(px, 0.22, pz);
    pin.castShadow = true;
    pedestalGroup.add(pin);
  }

  // --- 2. P-Type Crystal Assembly (Left Block) ---
  const pBlockGroup = new THREE.Group();
  pBlockGroup.position.set(-1.12, 1.18, 0);
  root.add(pBlockGroup);

  const slabShape = new THREE.Shape();
  const sw = 1.06;
  const sh = 0.72;
  const sc = 0.08;
  slabShape.moveTo(-sw + sc, -sh);
  slabShape.lineTo(sw - sc, -sh);
  slabShape.lineTo(sw, -sh + sc);
  slabShape.lineTo(sw, sh - sc);
  slabShape.lineTo(sw - sc, sh);
  slabShape.lineTo(-sw + sc, sh);
  slabShape.lineTo(-sw, sh - sc);
  slabShape.lineTo(-sw, -sh + sc);
  slabShape.closePath();

  const crystalShellGeo = track(
    new THREE.ExtrudeGeometry(slabShape, {
      depth: 1.54,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    })
  );
  crystalShellGeo.translate(0, 0, -0.77);

  const pShellMesh = new THREE.Mesh(crystalShellGeo, pCrystalShellMat);
  pShellMesh.renderOrder = 2;
  pShellMesh.castShadow = true;
  pBlockGroup.add(pShellMesh);

  // Edge wireframe highlight on P crystal
  const shellEdgesGeo = track(new THREE.EdgesGeometry(crystalShellGeo, 24));
  const pEdgeMat = track(
    new THREE.LineBasicMaterial({
      color: 0xfdba74,
      transparent: true,
      opacity: 0.38,
    })
  );
  pBlockGroup.add(new THREE.LineSegments(shellEdgesGeo, pEdgeMat));

  // P-type internal crystal lattice atoms via InstancedMesh (3x3x3 = 27 atoms)
  const atomGeo = track(new THREE.SphereGeometry(0.082, 16, 16));
  const latticeCount = 27;
  const pAtomsInstanced = new THREE.InstancedMesh(
    atomGeo,
    pLatticeAtomMat,
    latticeCount
  );
  const nAtomsInstanced = new THREE.InstancedMesh(
    atomGeo,
    nLatticeAtomMat,
    latticeCount
  );

  // Lattice covalent bond rods via InstancedMesh (54 bonds per slab)
  const bondGeo = track(new THREE.CylinderGeometry(0.016, 0.016, 1, 8));
  const pBondsInstanced = new THREE.InstancedMesh(bondGeo, bondRodMat, 54);
  const nBondsInstanced = new THREE.InstancedMesh(bondGeo, bondRodMat, 54);

  const populateLattice = (
    atoms: THREE.InstancedMesh,
    bonds: THREE.InstancedMesh,
    tintHex: number,
    impurityHex: number
  ) => {
    const xs = [-0.66, 0, 0.66];
    const ys = [-0.42, 0, 0.42];
    const zs = [-0.48, 0, 0.48];
    let idx = 0;
    let bIdx = 0;

    for (let ix = 0; ix < 3; ix++) {
      for (let iy = 0; iy < 3; iy++) {
        for (let iz = 0; iz < 3; iz++) {
          _vec3A.set(xs[ix], ys[iy], zs[iz]);
          const isDopant = (ix + iy + iz) % 5 === 2;
          _scale.setScalar(isDopant ? 1.24 : 0.94);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scale);
          atoms.setMatrixAt(idx, _mat4);
          _color.setHex(isDopant ? impurityHex : tintHex);
          atoms.setColorAt(idx, _color);
          idx++;

          // X-direction bond
          if (ix < 2) {
            const dx = xs[ix + 1] - xs[ix];
            _vec3B.set(xs[ix] + dx * 0.5, ys[iy], zs[iz]);
            _quat.setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
            _scale.set(1, dx, 1);
            _mat4.compose(_vec3B, _quat, _scale);
            bonds.setMatrixAt(bIdx++, _mat4);
          }
          // Y-direction bond
          if (iy < 2) {
            const dy = ys[iy + 1] - ys[iy];
            _vec3B.set(xs[ix], ys[iy] + dy * 0.5, zs[iz]);
            _quat.identity();
            _scale.set(1, dy, 1);
            _mat4.compose(_vec3B, _quat, _scale);
            bonds.setMatrixAt(bIdx++, _mat4);
          }
          // Z-direction bond
          if (iz < 2) {
            const dz = zs[iz + 1] - zs[iz];
            _vec3B.set(xs[ix], ys[iy], zs[iz] + dz * 0.5);
            _quat.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
            _scale.set(1, dz, 1);
            _mat4.compose(_vec3B, _quat, _scale);
            bonds.setMatrixAt(bIdx++, _mat4);
          }
        }
      }
    }
    atoms.instanceMatrix.needsUpdate = true;
    if (atoms.instanceColor) atoms.instanceColor.needsUpdate = true;
    atoms.computeBoundingSphere();

    bonds.count = bIdx;
    bonds.instanceMatrix.needsUpdate = true;
    bonds.computeBoundingSphere();
  };

  populateLattice(pAtomsInstanced, pBondsInstanced, 0xf59e0b, 0xf43f5e);
  populateLattice(nAtomsInstanced, nBondsInstanced, 0x38bdf8, 0x34d399);

  pBlockGroup.add(pAtomsInstanced);
  pBlockGroup.add(pBondsInstanced);

  // P-side Ohmic Gold Electrode Plate + Copper Terminal + Wire Bond
  const electrodeGeo = track(new THREE.BoxGeometry(0.14, 1.38, 1.48));
  const pElectrode = new THREE.Mesh(electrodeGeo, brushedGoldMat);
  pElectrode.position.set(-1.17, 0, 0);
  pElectrode.castShadow = true;
  pBlockGroup.add(pElectrode);

  const terminalCapGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 16));
  const pCap = new THREE.Mesh(terminalCapGeo, copperTerminalMat);
  pCap.position.set(-1.26, 0.42, 0.45);
  pCap.rotation.z = Math.PI / 2;
  pBlockGroup.add(pCap);

  const pWireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.32, 0.42, 0.45),
    new THREE.Vector3(-1.55, 0.48, 0.72),
    new THREE.Vector3(-1.46, -0.32, 1.08),
  ]);
  const pWireGeo = track(new THREE.TubeGeometry(pWireCurve, 24, 0.024, 8, false));
  const pWire = new THREE.Mesh(pWireGeo, brushedGoldMat);
  pBlockGroup.add(pWire);

  // --- 3. N-Type / Heterojunction Crystal Assembly (Right Block) ---
  const nBlockGroup = new THREE.Group();
  nBlockGroup.position.set(1.12, 1.18, 0);
  root.add(nBlockGroup);

  const nShellMesh = new THREE.Mesh(crystalShellGeo, nCrystalShellMat);
  nShellMesh.renderOrder = 2;
  nShellMesh.castShadow = true;
  nBlockGroup.add(nShellMesh);

  const nEdgeMat = track(
    new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.4,
    })
  );
  nBlockGroup.add(new THREE.LineSegments(shellEdgesGeo, nEdgeMat));
  nBlockGroup.add(nAtomsInstanced);
  nBlockGroup.add(nBondsInstanced);

  const nElectrode = new THREE.Mesh(electrodeGeo, brushedGoldMat);
  nElectrode.position.set(1.17, 0, 0);
  nElectrode.castShadow = true;
  nBlockGroup.add(nElectrode);

  const nCap = new THREE.Mesh(terminalCapGeo, copperTerminalMat);
  nCap.position.set(1.26, 0.42, 0.45);
  nCap.rotation.z = -Math.PI / 2;
  nBlockGroup.add(nCap);

  const nWireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.32, 0.42, 0.45),
    new THREE.Vector3(1.55, 0.48, 0.72),
    new THREE.Vector3(1.46, -0.32, 1.08),
  ]);
  const nWireGeo = track(new THREE.TubeGeometry(nWireCurve, 24, 0.024, 8, false));
  const nWire = new THREE.Mesh(nWireGeo, brushedGoldMat);
  nBlockGroup.add(nWire);

  // --- 4. Depletion Region & Electric Field Vector Arrows ---
  const depletionGroup = new THREE.Group();
  depletionGroup.position.set(0, 1.18, 0);
  root.add(depletionGroup);

  const barrierSlabGeo = track(new THREE.BoxGeometry(1, 1.56, 1.66, 4, 16, 16));
  const barrierSlab = new THREE.Mesh(barrierSlabGeo, barrierMat);
  barrierSlab.renderOrder = 1;
  depletionGroup.add(barrierSlab);

  const shaftGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10));
  const tipGeo = track(new THREE.ConeGeometry(0.052, 0.14, 12));
  const fieldArrows: THREE.Group[] = [];
  const arrowOffsets: Array<[number, number]> = [
    [0.32, 0.42],
    [-0.32, 0.42],
    [0.32, -0.42],
    [-0.32, -0.42],
  ];
  for (const [ay, az] of arrowOffsets) {
    const arrow = new THREE.Group();
    const shaft = new THREE.Mesh(shaftGeo, eFieldMat);
    shaft.rotation.z = Math.PI / 2;
    const tip = new THREE.Mesh(tipGeo, eFieldMat);
    tip.rotation.z = Math.PI / 2;
    tip.position.x = -0.26;
    arrow.add(shaft, tip);
    arrow.position.set(0.06, ay, az);
    depletionGroup.add(arrow);
    fieldArrows.push(arrow);
  }

  // --- 5. Dynamic Charge Carriers (Electrons & Holes via InstancedMesh) ---
  const CARRIER_COUNT = 44;
  const electronGeo = track(new THREE.SphereGeometry(0.055, 14, 14));
  const holeGeo = track(new THREE.TorusGeometry(0.052, 0.018, 10, 20));

  const electronsInstanced = new THREE.InstancedMesh(
    electronGeo,
    electronMat,
    CARRIER_COUNT
  );
  electronsInstanced.frustumCulled = false;
  root.add(electronsInstanced);

  const holesInstanced = new THREE.InstancedMesh(
    holeGeo,
    holeMat,
    CARRIER_COUNT
  );
  holesInstanced.frustumCulled = false;
  root.add(holesInstanced);

  const electronStates: CarrierState[] = [];
  const holeStates: CarrierState[] = [];
  for (let i = 0; i < CARRIER_COUNT; i++) {
    const lane = (i % 7) - 3;
    electronStates.push({
      x: 0.35 + ((i * 0.37) % 1.65),
      y: 0.65 + ((i * 0.29) % 1.06),
      z: -0.58 + ((i * 0.43) % 1.16),
      speed: 0.45 + (i % 5) * 0.14,
      phase: i * 0.63,
      lane,
    });
    holeStates.push({
      x: -0.35 - ((i * 0.41) % 1.65),
      y: 0.65 + ((i * 0.31) % 1.06),
      z: -0.58 + ((i * 0.39) % 1.16),
      speed: 0.42 + (i % 4) * 0.13,
      phase: i * 0.71,
      lane,
    });
  }

  // Recombination photon rings at junction
  const photonGeo = track(new THREE.TorusGeometry(0.14, 0.012, 8, 28));
  const photonMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
    })
  );
  const photonRings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(photonGeo, photonMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(0, 0.8 + i * 0.25, (i - 1.5) * 0.28);
    root.add(ring);
    photonRings.push(ring);
  }

  // --- 6. Dynamic 3D Conduction & Valence Energy Band Curves (InstancedMesh) ---
  const BAND_SEGMENTS = 38;
  const bandSegGeo = track(new THREE.SphereGeometry(0.036, 10, 10));
  const conductionBandMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.35,
    })
  );
  const valenceBandMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.35,
    })
  );
  const conductionBandInstanced = new THREE.InstancedMesh(
    bandSegGeo,
    conductionBandMat,
    BAND_SEGMENTS
  );
  const valenceBandInstanced = new THREE.InstancedMesh(
    bandSegGeo,
    valenceBandMat,
    BAND_SEGMENTS
  );
  conductionBandInstanced.frustumCulled = false;
  valenceBandInstanced.frustumCulled = false;
  root.add(conductionBandInstanced);
  root.add(valenceBandInstanced);

  // Animated state variables (damped smoothly)
  let currentDepletionWidth = 0.56;
  let currentBarrierHeight = 0.36;
  let currentExploded = 0;
  let currentHeteroBlend = 0;

  const update = (
    dt: number,
    elapsed: number,
    mode: PhysicsSimulationMode,
    explodedTarget: number
  ) => {
    const safeDt = Math.min(dt, 0.05);

    // Target parameters by physics mode
    let targetWidth = 0.54;
    let targetBarrier = 0.36;
    let targetHetero = 0;
    let targetBiasStrength = 0.45;

    if (mode === 'forward') {
      targetWidth = 0.2;
      targetBarrier = 0.1;
      targetBiasStrength = 0.95;
      barrierUniforms.uModeColor.value.setHex(0x34d399);
    } else if (mode === 'reverse') {
      targetWidth = 1.16;
      targetBarrier = 0.64;
      targetBiasStrength = 0.7;
      barrierUniforms.uModeColor.value.setHex(0xf43f5e);
    } else if (mode === 'heterojunction') {
      targetWidth = 0.42;
      targetBarrier = 0.46;
      targetHetero = 1;
      targetBiasStrength = 0.85;
      barrierUniforms.uModeColor.value.setHex(0xa855f7);
    } else {
      barrierUniforms.uModeColor.value.setHex(0x38bdf8);
    }

    currentDepletionWidth = THREE.MathUtils.damp(
      currentDepletionWidth,
      targetWidth,
      5.5,
      safeDt
    );
    currentBarrierHeight = THREE.MathUtils.damp(
      currentBarrierHeight,
      targetBarrier,
      5.5,
      safeDt
    );
    currentExploded = THREE.MathUtils.damp(
      currentExploded,
      explodedTarget,
      6.0,
      safeDt
    );
    currentHeteroBlend = THREE.MathUtils.damp(
      currentHeteroBlend,
      targetHetero,
      5.0,
      safeDt
    );

    // Update shader uniforms
    barrierUniforms.uTime.value = elapsed;
    barrierUniforms.uBiasStrength.value = THREE.MathUtils.damp(
      barrierUniforms.uBiasStrength.value,
      targetBiasStrength,
      5.0,
      safeDt
    );

    // Exploded view offsets & heterojunction crystal scale/color cue
    const sep = currentExploded * 0.72;
    pBlockGroup.position.x = -1.12 - sep;
    nBlockGroup.position.x = 1.12 + sep;
    nBlockGroup.scale.y = 1 + currentHeteroBlend * 0.14;

    // Depletion slab width
    barrierSlab.scale.x = Math.max(0.14, currentDepletionWidth);
    fieldArrows.forEach((arrow, idx) => {
      const arrowScale =
        mode === 'forward' ? 0.55 : mode === 'reverse' ? 1.35 : 0.95;
      arrow.scale.x = THREE.MathUtils.damp(arrow.scale.x, arrowScale, 6, safeDt);
      arrow.position.x = Math.sin(elapsed * 2 + idx) * 0.03;
    });

    // Update dynamic Conduction (Ec) & Valence (Ev) Energy Band curves
    const span = 2.08 + sep * 0.85;
    const steepness = 3.6 / Math.max(0.24, currentDepletionWidth);
    for (let i = 0; i < BAND_SEGMENTS; i++) {
      const t = i / (BAND_SEGMENTS - 1);
      const bx = -span + t * span * 2;
      const sigmoid = 1 / (1 + Math.exp(-bx * steepness));
      // Band bends downward from P-side (left) to N-side (right)
      const bandShift = (0.5 - sigmoid) * currentBarrierHeight;
      // Heterojunction discontinuity notch (ΔEc) & wider right bandgap
      const heteroNotch =
        currentHeteroBlend *
        (bx > 0 ? 0.14 : -0.08) *
        Math.exp(-(bx * bx) / 0.25);
      const heteroGapBoost = currentHeteroBlend * (bx > 0 ? 0.12 : 0);

      const ecY = 2.52 + bandShift + heteroNotch + heteroGapBoost;
      const evY = 2.16 + bandShift - heteroGapBoost * 0.6;

      _quat.identity();
      _scale.set(1.35, 0.75, 0.75);
      _vec3A.set(bx, ecY + Math.sin(elapsed * 2.0 + t * 4) * 0.012, 0);
      _mat4.compose(_vec3A, _quat, _scale);
      conductionBandInstanced.setMatrixAt(i, _mat4);

      _vec3A.set(bx, evY + Math.sin(elapsed * 2.0 + t * 4) * 0.012, 0);
      _mat4.compose(_vec3A, _quat, _scale);
      valenceBandInstanced.setMatrixAt(i, _mat4);
    }
    conductionBandInstanced.instanceMatrix.needsUpdate = true;
    valenceBandInstanced.instanceMatrix.needsUpdate = true;

    // Update Electron charge carriers (N-side -> P-side under forward bias)
    for (let i = 0; i < CARRIER_COUNT; i++) {
      const st = electronStates[i];
      if (mode === 'forward') {
        st.x -= st.speed * 1.55 * safeDt;
        if (st.x < -1.95 - sep) st.x = 2.0 + sep;
      } else if (mode === 'reverse') {
        const targetFloor = 0.72 + (i % 5) * 0.26 + sep;
        st.x = THREE.MathUtils.damp(st.x, targetFloor, 3.2, safeDt);
      } else if (mode === 'heterojunction') {
        // 2DEG accumulation right near the hetero-interface x ~ 0.18
        const wellTarget = i % 3 === 0 ? 0.14 : 0.45 + ((i * 0.23) % 1.45);
        st.x = THREE.MathUtils.damp(
          st.x,
          wellTarget + Math.sin(elapsed * st.speed + st.phase) * 0.12 + sep * 0.4,
          3.8,
          safeDt
        );
      } else {
        st.x += Math.sin(elapsed * st.speed * 1.8 + st.phase) * 0.28 * safeDt;
        st.x = THREE.MathUtils.clamp(st.x, 0.26 + sep * 0.5, 2.02 + sep);
      }

      const bobY = st.y + Math.sin(elapsed * 2.4 + st.phase) * 0.04;
      const bobZ = st.z + Math.cos(elapsed * 2.1 + st.phase) * 0.04;
      _vec3A.set(st.x, bobY, bobZ);
      _quat.identity();
      const s = 0.88 + 0.18 * Math.sin(elapsed * 4 + st.phase);
      _scale.setScalar(s);
      _mat4.compose(_vec3A, _quat, _scale);
      electronsInstanced.setMatrixAt(i, _mat4);
    }
    electronsInstanced.instanceMatrix.needsUpdate = true;

    // Update Hole charge carriers (P-side -> N-side under forward bias)
    for (let i = 0; i < CARRIER_COUNT; i++) {
      const st = holeStates[i];
      if (mode === 'forward') {
        st.x += st.speed * 1.35 * safeDt;
        if (st.x > 1.95 + sep) st.x = -2.0 - sep;
      } else if (mode === 'reverse') {
        const targetFloor = -0.72 - (i % 5) * 0.26 - sep;
        st.x = THREE.MathUtils.damp(st.x, targetFloor, 3.2, safeDt);
      } else if (mode === 'heterojunction') {
        st.x = THREE.MathUtils.damp(
          st.x,
          -0.42 - ((i * 0.21) % 1.45) - sep * 0.4,
          3.4,
          safeDt
        );
      } else {
        st.x += Math.cos(elapsed * st.speed * 1.7 + st.phase) * 0.26 * safeDt;
        st.x = THREE.MathUtils.clamp(st.x, -2.02 - sep, -0.26 - sep * 0.5);
      }

      const bobY = st.y + Math.cos(elapsed * 2.2 + st.phase) * 0.04;
      const bobZ = st.z + Math.sin(elapsed * 1.9 + st.phase) * 0.04;
      _vec3A.set(st.x, bobY, bobZ);
      _quat.setFromEuler(
        new THREE.Euler(elapsed * 1.4 + st.phase, elapsed * 0.9, 0)
      );
      _scale.setScalar(1);
      _mat4.compose(_vec3A, _quat, _scale);
      holesInstanced.setMatrixAt(i, _mat4);
    }
    holesInstanced.instanceMatrix.needsUpdate = true;

    // Recombination photon wave pulses in Forward Bias / Heterojunction
    const activePhotonOpacity =
      mode === 'forward' ? 0.65 : mode === 'heterojunction' ? 0.4 : 0;
    photonMat.opacity = THREE.MathUtils.damp(
      photonMat.opacity,
      activePhotonOpacity,
      5,
      safeDt
    );
    photonRings.forEach((ring, idx) => {
      const cycle = (elapsed * 1.1 + idx * 0.25) % 1;
      ring.scale.setScalar(0.35 + cycle * 1.65);
    });
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { root, update, dispose };
}
