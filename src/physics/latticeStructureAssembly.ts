import * as THREE from 'three';
import type { ProceduralTextureSet } from './semiconductorMaterials';

export type LatticeDopingMode = 'intrinsic' | 'n-type' | 'p-type';

export interface LatticeStructureController {
  root: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    mode: LatticeDopingMode,
    explodedTarget: number
  ) => void;
  dispose: () => void;
}

const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _mat4 = new THREE.Matrix4();
const _offset = new THREE.Vector3();

export function buildLatticeStructureAssembly(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): LatticeStructureController {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();

  // --- Ground Radial Contact Shadow ---
  const shadowGeo = track(new THREE.PlaneGeometry(7.6, 7.6));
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

  // --- 1. Optical Pedestal & Wafer Ring Stage (y = 0 grounded) ---
  const baseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x151e2f,
      roughness: 0.78,
      metalness: 0.14,
      bumpMap: textures.waferGridBump,
      bumpScale: 0.014,
    })
  );
  const ringMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2c3952,
      roughness: 0.34,
      metalness: 0.86,
      roughnessMap: textures.brushedMetalRoughness,
    })
  );
  const goldMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4c152,
      roughness: 0.16,
      metalness: 0.96,
      anisotropy: 0.8,
      roughnessMap: textures.brushedMetalRoughness,
    })
  );

  const stageProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(2.75, 0),
    new THREE.Vector2(2.82, 0.08),
    new THREE.Vector2(2.68, 0.22),
    new THREE.Vector2(2.25, 0.26),
    new THREE.Vector2(2.2, 0.34),
    new THREE.Vector2(0, 0.34),
  ];
  const stageGeo = track(new THREE.LatheGeometry(stageProfile, 48));
  const stageMesh = new THREE.Mesh(stageGeo, baseMat);
  stageMesh.castShadow = true;
  stageMesh.receiveShadow = true;
  root.add(stageMesh);

  const bevelRingGeo = track(new THREE.TorusGeometry(2.35, 0.055, 14, 64));
  bevelRingGeo.rotateX(Math.PI / 2);
  const bevelRing = new THREE.Mesh(bevelRingGeo, ringMat);
  bevelRing.position.y = 0.28;
  root.add(bevelRing);

  const pinGeo = track(new THREE.CylinderGeometry(0.06, 0.08, 0.16, 16));
  const pinAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
  for (const angle of pinAngles) {
    const pin = new THREE.Mesh(pinGeo, goldMat);
    pin.position.set(Math.cos(angle) * 2.48, 0.3, Math.sin(angle) * 2.48);
    root.add(pin);
  }

  // --- 2. 3D Silicon Crystal Lattice (3x3 Planar Diamond-Bond Matrix) ---
  const latticeGroup = new THREE.Group();
  latticeGroup.position.set(0, 1.85, 0);
  root.add(latticeGroup);

  const siCoreGeo = track(new THREE.SphereGeometry(0.21, 24, 24));
  const siCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.28,
      metalness: 0.72,
    })
  );
  const siShellGeo = track(new THREE.SphereGeometry(0.32, 24, 24));
  const siShellMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x94a3b8,
      roughness: 0.12,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.65,
      transparent: true,
      opacity: isSoftwareGl ? 0.3 : 0.78,
      ior: 1.65,
      clearcoat: 0.9,
      depthWrite: false,
    })
  );

  // 9 crystal lattice positions (4 = center host/dopant atom)
  const gridCoords: Array<[number, number, number]> = [
    [-1.5, 1.18, -0.18],
    [0, 1.18, 0.2],
    [1.5, 1.18, -0.18],
    [-1.5, 0, 0.2],
    [0, 0, 0], // Center host/dopant site
    [1.5, 0, 0.2],
    [-1.5, -1.18, -0.18],
    [0, -1.18, 0.2],
    [1.5, -1.18, -0.18],
  ];

  const outerAtomGroups: THREE.Group[] = [];
  gridCoords.forEach(([x, y, z], idx) => {
    if (idx === 4) return;
    const atomGroup = new THREE.Group();
    atomGroup.position.set(x, y, z);

    const core = new THREE.Mesh(siCoreGeo, siCoreMat);
    core.castShadow = true;
    const shell = new THREE.Mesh(siShellGeo, siShellMat);
    shell.renderOrder = 2;

    atomGroup.add(core, shell);
    latticeGroup.add(atomGroup);
    outerAtomGroups.push(atomGroup);
  });

  // --- 3. Central Host/Dopant Atom (Si +4, P +5 Donor, or B +3 Acceptor) ---
  const centerAtomGroup = new THREE.Group();
  latticeGroup.add(centerAtomGroup);

  const centerCoreGeo = track(new THREE.SphereGeometry(0.28, 28, 28));
  const centerCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: 0x1e293b,
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.78,
    })
  );
  const centerCore = new THREE.Mesh(centerCoreGeo, centerCoreMat);
  centerCore.castShadow = true;
  centerAtomGroup.add(centerCore);

  const centerShellGeo = track(new THREE.SphereGeometry(0.41, 28, 28));
  const centerShellMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.34 : 0.85,
      ior: 1.75,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );
  const centerShell = new THREE.Mesh(centerShellGeo, centerShellMat);
  centerShell.renderOrder = 2;
  centerAtomGroup.add(centerShell);

  // +1 Extra Free Electron & its loose outer orbital halo (N-Type Donor P+5 only)
  const donorOrbitGeo = track(new THREE.TorusGeometry(0.74, 0.015, 10, 48));
  const donorOrbitMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
    })
  );
  const donorOrbitRing = new THREE.Mesh(donorOrbitGeo, donorOrbitMat);
  donorOrbitRing.rotation.x = Math.PI / 3;
  centerAtomGroup.add(donorOrbitRing);

  const donor5thElecGeo = track(new THREE.SphereGeometry(0.095, 18, 18));
  const donor5thElecMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.75,
      roughness: 0.15,
    })
  );
  const donor5thElec = new THREE.Mesh(donor5thElecGeo, donor5thElecMat);
  centerAtomGroup.add(donor5thElec);

  // Subtle glow halo around the +1 extra electron so it stands out unmistakably
  const donorHaloGeo = track(new THREE.RingGeometry(0.12, 0.16, 24));
  const donorHaloMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    })
  );
  const donorHalo = new THREE.Mesh(donorHaloGeo, donorHaloMat);
  donor5thElec.add(donorHalo);

  // +1 Extra Hole vacancy inside the incomplete 4th covalent bond (P-Type Acceptor B+3 only)
  const vacancyGeo = track(new THREE.TorusGeometry(0.115, 0.03, 12, 28));
  const vacancyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfdba74,
      emissive: 0xf97316,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    })
  );
  const centralHoleRing = new THREE.Mesh(vacancyGeo, vacancyMat);
  centerAtomGroup.add(centralHoleRing);

  // --- 4. Covalent Bond Sharing Bridges & Electron Pairs ---
  const bondPairs: Array<[number, number]> = [
    [0, 1],
    [1, 2],
    [3, 4], // Central Left covalent bond
    [4, 5], // Central Right covalent bond (incomplete in P-Type!)
    [6, 7],
    [7, 8],
    [0, 3],
    [3, 6],
    [1, 4], // Central Top covalent bond
    [4, 7], // Central Bottom covalent bond
    [2, 5],
    [5, 8],
  ];

  // Outer translucent covalent-sharing sheath showing where electrons are shared
  const sheathGeo = track(new THREE.CylinderGeometry(0.145, 0.145, 0.72, 16, 1, true));
  const sheathMatComplete = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.25,
      roughness: 0.2,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const sheathMatIncomplete = track(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xc2410c,
      emissiveIntensity: 0.3,
      roughness: 0.2,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  // Twin parallel bond rods representing 2-electron covalent sharing
  const bondCylGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 1, 10));
  const bondMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.4,
      metalness: 0.65,
      transparent: true,
      opacity: 0.7,
    })
  );

  interface BondVisual {
    rodA: THREE.Mesh;
    rodB: THREE.Mesh;
    sheath: THREE.Mesh;
    a: number;
    b: number;
    isCenterBond: boolean;
    isIncompleteTarget: boolean;
  }

  const bondVisuals: BondVisual[] = [];
  for (const [a, b] of bondPairs) {
    const isCenterBond = a === 4 || b === 4;
    const isIncompleteTarget = (a === 4 && b === 5) || (a === 5 && b === 4);

    const rodA = new THREE.Mesh(bondCylGeo, bondMat);
    const rodB = new THREE.Mesh(bondCylGeo, bondMat);
    const sheath = new THREE.Mesh(
      sheathGeo,
      isIncompleteTarget ? sheathMatIncomplete : sheathMatComplete
    );
    sheath.visible = isCenterBond;

    latticeGroup.add(rodA, rodB, sheath);
    bondVisuals.push({
      rodA,
      rodB,
      sheath,
      a,
      b,
      isCenterBond,
      isIncompleteTarget,
    });
  }

  // --- 5. Shared Covalent Electron Pairs (2 electrons per bond = 24 total) ---
  // Each pair clearly shares between atom A and atom B along the covalent bridge
  const BOND_ELEC_COUNT = bondPairs.length * 2;
  const elecSphereGeo = track(new THREE.SphereGeometry(0.062, 14, 14));
  const sharedElecMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.2,
    })
  );
  const bondElectronsInstanced = new THREE.InstancedMesh(
    elecSphereGeo,
    sharedElecMat,
    BOND_ELEC_COUNT
  );
  bondElectronsInstanced.frustumCulled = false;
  latticeGroup.add(bondElectronsInstanced);

  // Smooth damped visual states
  const currentCenterColor = new THREE.Color(0x94a3b8);
  const targetCenterColor = new THREE.Color(0x94a3b8);
  const currentShellColor = new THREE.Color(0x94a3b8);
  const targetShellColor = new THREE.Color(0x94a3b8);
  let currentExploded = 0;
  let nBlend = 0;
  let pBlend = 0;

  const posA = new THREE.Vector3();
  const posB = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const perpVec = new THREE.Vector3();

  const update = (
    dt: number,
    elapsed: number,
    mode: LatticeDopingMode,
    explodedTarget: number
  ) => {
    const safeDt = Math.min(dt, 0.05);
    currentExploded = THREE.MathUtils.damp(
      currentExploded,
      explodedTarget,
      6.0,
      safeDt
    );

    const targetN = mode === 'n-type' ? 1 : 0;
    const targetP = mode === 'p-type' ? 1 : 0;
    nBlend = THREE.MathUtils.damp(nBlend, targetN, 5.5, safeDt);
    pBlend = THREE.MathUtils.damp(pBlend, targetP, 5.5, safeDt);

    if (mode === 'n-type') {
      targetCenterColor.setHex(0x38bdf8);
      targetShellColor.setHex(0x0ea5e9);
    } else if (mode === 'p-type') {
      targetCenterColor.setHex(0xf59e0b);
      targetShellColor.setHex(0xf97316);
    } else {
      targetCenterColor.setHex(0x94a3b8);
      targetShellColor.setHex(0xcbd5e1);
    }

    currentCenterColor.lerp(targetCenterColor, 1 - Math.exp(-5.5 * safeDt));
    currentShellColor.lerp(targetShellColor, 1 - Math.exp(-5.5 * safeDt));
    centerCoreMat.color.copy(currentCenterColor);
    centerCoreMat.emissive.copy(currentCenterColor).multiplyScalar(0.38);
    centerShellMat.color.copy(currentShellColor);

    const expScale = 1 + currentExploded * 0.34;
    let outerIdx = 0;
    const activeCoords: THREE.Vector3[] = [];
    for (let i = 0; i < gridCoords.length; i++) {
      const [bx, by, bz] = gridCoords[i];
      if (i === 4) {
        activeCoords.push(new THREE.Vector3(0, 0, 0));
      } else {
        const g = outerAtomGroups[outerIdx++];
        g.position.set(bx * expScale, by * expScale, bz * expScale);
        activeCoords.push(g.position);
      }
    }

    // Update covalent bonds, sharing sheaths, and shared electron pairs
    for (let i = 0; i < bondVisuals.length; i++) {
      const bv = bondVisuals[i];
      posA.copy(activeCoords[bv.a]);
      posB.copy(activeCoords[bv.b]);
      _vec3.subVectors(posB, posA);
      const dist = _vec3.length();
      _vec3.normalize();
      _quat.setFromUnitVectors(upVec, _vec3);

      // Compute perpendicular offset for parallel covalent pair rods
      perpVec.set(-_vec3.y, _vec3.x, 0.25);
      if (perpVec.lengthSq() < 0.01) perpVec.set(0, 0, 1);
      perpVec.normalize().multiplyScalar(0.055);

      bv.rodA.position.copy(posA).addScaledVector(_vec3, dist * 0.5).add(perpVec);
      bv.rodA.quaternion.copy(_quat);
      bv.rodA.scale.set(1, dist * 0.72, 1);

      bv.rodB.position.copy(posA).addScaledVector(_vec3, dist * 0.5).sub(perpVec);
      bv.rodB.quaternion.copy(_quat);
      bv.rodB.scale.set(1, dist * 0.72, 1);
      // In P-Type, fade/hide the second covalent rod on the incomplete bond!
      bv.rodB.visible = !(bv.isIncompleteTarget && pBlend > 0.5);

      if (bv.isCenterBond) {
        bv.sheath.position.copy(posA).addScaledVector(_vec3, dist * 0.5);
        bv.sheath.quaternion.copy(_quat);
        bv.sheath.scale.set(1, dist * 0.65, 1);
        if (bv.isIncompleteTarget) {
          sheathMatIncomplete.color.setHex(pBlend > 0.35 ? 0xf97316 : 0x38bdf8);
          sheathMatIncomplete.emissive.setHex(
            pBlend > 0.35 ? 0xc2410c : 0x0369a1
          );
        }
      }

      // Position the 2 shared valence electrons smoothly along this covalent bond
      for (let pair = 0; pair < 2; pair++) {
        const idx = i * 2 + pair;
        // Slow, clear back-and-forth sharing oscillation between the two atoms
        const phase = elapsed * 1.45 + i * 0.65 + pair * Math.PI;
        const shareT = 0.5 + 0.16 * Math.sin(phase);
        const sideSign = pair === 0 ? 1 : -1;

        _offset.copy(perpVec).multiplyScalar(1.35 * sideSign);
        _vec3
          .copy(posA)
          .lerp(posB, shareT)
          .add(_offset);

        _quat.identity();
        // On the incomplete central bond in P-Type, hide the missing electron (pair === 0)
        // and place the +1 Extra Hole vacancy right at its position!
        if (bv.isIncompleteTarget && pair === 0) {
          const hideScale = Math.max(0.0001, 1 - pBlend);
          _scale.setScalar(bv.isCenterBond ? hideScale * 1.15 : hideScale);

          centralHoleRing.position.copy(_vec3);
          centralHoleRing.visible = pBlend > 0.05;
          centralHoleRing.scale.setScalar(
            pBlend * (1.0 + 0.12 * Math.sin(elapsed * 3.5))
          );
          centralHoleRing.rotation.y = elapsed * 1.4;
          centralHoleRing.rotation.x = Math.sin(elapsed * 1.1) * 0.35;
        } else {
          _scale.setScalar(bv.isCenterBond ? 1.15 : 0.95);
        }

        _mat4.compose(_vec3, _quat, _scale);
        bondElectronsInstanced.setMatrixAt(idx, _mat4);
      }
    }
    bondElectronsInstanced.instanceMatrix.needsUpdate = true;

    // +1 Extra Free Donor Electron (N-Type P+5 only)
    donorOrbitMat.opacity = nBlend * 0.65;
    donorOrbitRing.rotation.z = elapsed * 0.65;
    donor5thElec.visible = nBlend > 0.04;
    donor5thElec.scale.setScalar(nBlend);
    const dAngle = elapsed * 1.9;
    donor5thElec.position.set(
      Math.cos(dAngle) * 0.74,
      Math.sin(dAngle) * 0.38,
      Math.sin(dAngle + 0.75) * 0.62
    );
    donorHalo.rotation.y = elapsed * 2.0;
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { root, update, dispose };
}
