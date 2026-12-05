import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { createProceduralTextures } from '../physics/semiconductorMaterials';
import {
  buildPnBatteryAssembly,
  type BatteryBiasMode,
} from '../physics/pnBatteryAssembly';

interface PnBatteryScene3DProps {
  mode: BatteryBiasMode;
  onModeChange: (mode: BatteryBiasMode) => void;
  voltage: number;
  onVoltageChange: (v: number) => void;
}

const BIAS_META: Array<{
  id: BatteryBiasMode;
  label: string;
  caption: string;
}> = [
  {
    id: 'forward',
    label: 'Forward Bias (+P / −N)',
    caption: 'Battery opposes barrier · narrow depletion · active current',
  },
  {
    id: 'reverse',
    label: 'Reverse Bias (−P / +N)',
    caption: 'Battery aids barrier · wide depletion · current blocked',
  },
  {
    id: 'open',
    label: 'Open Circuit (No Bias)',
    caption: 'Switch open · equilibrium built-in potential V₀',
  },
];

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function PnBatteryScene3D({
  mode,
  onModeChange,
  voltage,
  onVoltageChange,
}: PnBatteryScene3DProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<BatteryBiasMode>(mode);
  const voltageRef = useRef<number>(voltage);
  const cameraResetRef = useRef<boolean>(false);

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    voltageRef.current = voltage;
  }, [voltage]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b101b);
    scene.fog = new THREE.FogExp2(0x0b101b, 0.03);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    const defaultCamPos = new THREE.Vector3(0.45, 3.65, 6.65);
    const defaultTarget = new THREE.Vector3(0, 0.72, 0.15);
    camera.position.copy(defaultCamPos);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
    keyLight.position.set(4.5, 8.0, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85));

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.3);
    rimLight.position.set(-5.0, 4.0, -4.5);
    scene.add(rimLight);

    const textures = createProceduralTextures(
      renderer.capabilities.getMaxAnisotropy()
    );
    const benchGeo = new THREE.CircleGeometry(15, 48);
    const benchMat = new THREE.MeshStandardMaterial({
      color: 0x0d1424,
      roughness: 0.88,
      metalness: 0.08,
      bumpMap: textures.waferGridBump,
      bumpScale: 0.008,
    });
    const benchMesh = new THREE.Mesh(benchGeo, benchMat);
    benchMesh.rotation.x = -Math.PI / 2;
    benchMesh.position.y = -0.002;
    benchMesh.receiveShadow = true;
    scene.add(benchMesh);

    const assembly = buildPnBatteryAssembly(textures, isSoftwareGl);
    scene.add(assembly.root);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.8;
    controls.maxDistance = 12.0;
    controls.minPolarAngle = 0.3;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.autoRotate = !isSoftwareGl && !prefersReducedMotion;
    controls.autoRotateSpeed = 0.38;

    const handleControlStart = () => {
      cameraResetRef.current = false;
    };
    controls.addEventListener('start', handleControlStart);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 1);
        const h = Math.max(entry.contentRect.height, 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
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

    const tick = () => {
      if (disposed) return;
      const dt = clock.getDelta();
      const elapsed = clock.getElapsedTime();

      if (cameraResetRef.current) {
        const alpha = 1 - Math.exp(-6.5 * Math.min(dt, 0.05));
        camera.position.lerp(defaultCamPos, alpha);
        controls.target.lerp(defaultTarget, alpha);
        if (camera.position.distanceTo(defaultCamPos) < 0.02) {
          camera.position.copy(defaultCamPos);
          controls.target.copy(defaultTarget);
          cameraResetRef.current = false;
        }
      }

      assembly.update(dt, elapsed, modeRef.current, voltageRef.current);
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      assembly.dispose();
      benchGeo.dispose();
      benchMat.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const meta = BIAS_META.find((m) => m.id === mode) ?? BIAS_META[0];

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-slate-700/60 bg-[#0B101B]">
      <div
        ref={canvasMountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D P-N Junction Diode with External Battery in Forward and Reverse Bias"
      />

      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B101B] p-6 text-center">
          <p className="font-display text-lg font-semibold text-slate-100">
            3D Viewport Unavailable
          </p>
          <p className="mt-2 max-w-sm text-sm text-slate-400">
            WebGL rendering was interrupted. Reload to restore the battery
            bias circuit simulation.
          </p>
        </div>
      )}

      <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-3">
        <div className="rounded-xl border border-slate-700/70 bg-[#0F172A]/90 px-3.5 py-2">
          <div className="text-xs font-medium text-slate-200">{meta.label}</div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {meta.caption}
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-slate-700/70 bg-[#0F172A]/90 px-3.5 py-2 text-[11px] text-slate-300">
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" />
            + Battery Anode
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-500" />
            − Battery Cathode
          </span>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0F172A]/95 px-3 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Show Controls
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Hide Controls
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-[#0F172A]/92 p-1.5 shadow-xl">
            <div
              className="flex flex-wrap items-center gap-1"
              role="group"
              aria-label="Battery bias mode"
            >
              {BIAS_META.map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onModeChange(item.id)}
                    className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                      active
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 border-l border-slate-700/70 pl-2.5">
              <label className="flex items-center gap-2 text-[11px] text-slate-300 whitespace-nowrap">
                <span className="font-mono tabular-nums">
                  V = {voltage.toFixed(1)} V
                </span>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={voltage}
                  onChange={(e) => onVoltageChange(parseFloat(e.target.value))}
                  aria-label="Battery applied voltage in volts"
                  className="h-1.5 w-20 cursor-pointer accent-sky-400"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  cameraResetRef.current = true;
                }}
                className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
                title="Reset camera angle"
                aria-label="Reset 3D camera angle"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
