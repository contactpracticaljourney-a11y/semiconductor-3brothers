import * as THREE from 'three';

export interface ProceduralTextureSet {
  waferGridBump: THREE.CanvasTexture;
  brushedMetalRoughness: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Etched silicon wafer & optical bench grid bump map (linear data map)
  const gridCanvas = document.createElement('canvas');
  gridCanvas.width = 512;
  gridCanvas.height = 512;
  const gctx = gridCanvas.getContext('2d')!;
  gctx.fillStyle = '#808080';
  gctx.fillRect(0, 0, 512, 512);

  gctx.strokeStyle = '#505050';
  gctx.lineWidth = 2;
  const step = 32;
  for (let i = 0; i <= 512; i += step) {
    gctx.beginPath();
    gctx.moveTo(i, 0);
    gctx.lineTo(i, 512);
    gctx.stroke();

    gctx.beginPath();
    gctx.moveTo(0, i);
    gctx.lineTo(512, i);
    gctx.stroke();
  }

  // Micro die markings
  gctx.fillStyle = '#9a9a9a';
  for (let x = 8; x < 512; x += step) {
    for (let y = 8; y < 512; y += step) {
      gctx.fillRect(x, y, 4, 4);
    }
  }

  const waferGridBump = new THREE.CanvasTexture(gridCanvas);
  waferGridBump.wrapS = THREE.RepeatWrapping;
  waferGridBump.wrapT = THREE.RepeatWrapping;
  waferGridBump.repeat.set(3, 3);
  waferGridBump.anisotropy = maxAnisotropy;

  // 2. Anisotropic brushed metal roughness map (linear data map)
  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = 256;
  metalCanvas.height = 256;
  const mctx = metalCanvas.getContext('2d')!;
  mctx.fillStyle = '#404040';
  mctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const shade = 48 + Math.floor(((Math.sin(y * 1.7) + 1) * 0.5) * 42);
    mctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    mctx.fillRect(0, y, 256, 1);
  }
  const brushedMetalRoughness = new THREE.CanvasTexture(metalCanvas);
  brushedMetalRoughness.wrapS = THREE.RepeatWrapping;
  brushedMetalRoughness.wrapT = THREE.RepeatWrapping;
  brushedMetalRoughness.anisotropy = maxAnisotropy;

  // 3. Soft radial contact shadow map (sRGB color/alpha)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(3, 6, 14, 0.85)');
  grad.addColorStop(0.55, 'rgba(5, 10, 22, 0.42)');
  grad.addColorStop(1, 'rgba(11, 16, 27, 0.0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 256, 256);

  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.anisotropy = maxAnisotropy;

  return {
    waferGridBump,
    brushedMetalRoughness,
    contactShadowMap,
    dispose: () => {
      waferGridBump.dispose();
      brushedMetalRoughness.dispose();
      contactShadowMap.dispose();
    },
  };
}

export interface JunctionWaveUniforms {
  uTime: { value: number };
  uBiasStrength: { value: number };
  uModeColor: { value: THREE.Color };
}

export function createDepletionBarrierMaterial(): {
  material: THREE.MeshStandardMaterial;
  uniforms: JunctionWaveUniforms;
} {
  const uniforms: JunctionWaveUniforms = {
    uTime: { value: 0 },
    uBiasStrength: { value: 0.4 },
    uModeColor: { value: new THREE.Color(0x38bdf8) },
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.15,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uBiasStrength = uniforms.uBiasStrength;
    shader.uniforms.uModeColor = uniforms.uModeColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uBiasStrength;
        varying vec3 vLocalPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLocalPos = position;
        float ripple = sin(position.y * 5.0 - uTime * 3.2) * cos(position.z * 4.5 + uTime * 2.1);
        transformed.x += ripple * 0.018 * (0.4 + uBiasStrength);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec3 uModeColor;
        varying vec3 vLocalPos;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float scan = 0.55 + 0.45 * sin(vLocalPos.y * 8.0 - uTime * 3.8);
        totalEmissiveRadiance = uModeColor * (0.45 + 0.55 * scan);`
      );
  };

  return { material, uniforms };
}
