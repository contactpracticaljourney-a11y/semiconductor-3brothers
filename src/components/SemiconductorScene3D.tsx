import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Layers, RotateCcw } from 'lucide-react';
import { createProceduralTextures } from '../physics/semiconductorMaterials';
import {
  buildSemiconductorAssembly,
  type PhysicsSimulationMode,
} from '../physics/semiconductorAssembly';

interface SemiconductorScene3DProps {
  mode: PhysicsSimulationMode;
  onModeChange: (mode: PhysicsSimulationMode) => void;
  compactHeader?: boolean;
}

const MODE_LABELS: Array<{
  id: PhysicsSimulationMode;
  label: string;
  caption: string;
}> = [
  {
    id: 'equilibrium',
    label: 'P–N Equilibrium',
    caption: 'Balanced diffusion & built-in electric field',
  },
  {
    id: 'forward',
    label: 'Forward Bias',
    caption: 'Narrow depletion zone · active e⁻/h⁺ flow',
  },
  {
    id: 'reverse',
    label: 'Reverse Bias',
    caption: 'Widened depletion barrier · blocked current',
  },
  {
    id: 'heterojunction',
    label: 'Heterojunction',
    caption: 'Dissimilar bandgaps · AlGaAs / GaAs interface',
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

export function SemiconductorScene3D({
  mode,
  onModeChange,
  compactHeader = false,
}: SemiconductorScene3DProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<PhysicsSimulationMode>(mode);
  const explodedRef = useRef<number>(0);
  const cameraResetRequestedRef = useRef<boolean>(false);

  const [exploded, setExploded] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    explodedRef.current = exploded ? 1 : 0;
  }, [exploded]);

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
    scene.fog = new THREE.FogExp2(0x0b101b, 0.032);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    const defaultCamPos = new THREE.Vector3(0.45, 2.75, 6.2);
    const defaultTarget = new THREE.Vector3(0, 1.15, 0);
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

    // Mandatory studio environment map via RoomEnvironment on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Three-point warm/cool studio lighting rig
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
    keyLight.position.set(4.5, 7.5, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiFill = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85);
    scene.add(hemiFill);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-5.0, 3.8, -4.5);
    scene.add(rimLight);

    // Subtle ground laboratory surface plane
    const textures = createProceduralTextures(
      renderer.capabilities.getMaxAnisotropy()
    );
    const benchGeo = new THREE.CircleGeometry(14, 48);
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

    const assembly = buildSemiconductorAssembly(textures, isSoftwareGl);
    scene.add(assembly.root);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.4;
    controls.maxDistance = 11.5;
    controls.minPolarAngle = 0.3;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.autoRotate = !isSoftwareGl && !prefersReducedMotion;
    controls.autoRotateSpeed = 0.65;

    const handleControlStart = () => {
      cameraResetRequestedRef.current = false;
    };
    controls.addEventListener('start', handleControlStart);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // WebGL context safety listeners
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

    // ResizeObserver for responsive split pane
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

    // Animation loop (paced via afterDraw on software WebGL, rAF on GPU)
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

      if (cameraResetRequestedRef.current) {
        const alpha = 1 - Math.exp(-6.5 * Math.min(dt, 0.05));
        camera.position.lerp(defaultCamPos, alpha);
        controls.target.lerp(defaultTarget, alpha);
        if (camera.position.distanceTo(defaultCamPos) < 0.02) {
          camera.position.copy(defaultCamPos);
          controls.target.copy(defaultTarget);
          cameraResetRequestedRef.current = false;
        }
      }

      assembly.update(dt, elapsed, modeRef.current, explodedRef.current);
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

  const activeModeInfo =
    MODE_LABELS.find((m) => m.id === mode) ?? MODE_LABELS[0];

  return (
    <div className="relative w-full h-full overflow-hidden rounded-2xl border border-slate-700/60 bg-[#0B101B]">
      {/* Dedicated WebGL Mount Container (never re-rendered by sibling HUD) */}
      <div
        ref={canvasMountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D P-N Junction and Heterojunction Semiconductor Physics Simulation"
      />

      {/* Fallback when WebGL context is unavailable */}
      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B101B] p-6 text-center">
          <p className="font-display text-lg font-semibold text-slate-100">
            3D Viewport Unavailable
          </p>
          <p className="mt-2 max-w-sm text-sm text-slate-400">
            WebGL rendering was interrupted. Reload the slide to restore the
            P–N junction crystal simulation.
          </p>
        </div>
      )}

      {/* Minimal Top-Left Legend Overlay (solid rgba surface, no backdrop-filter) */}
      {!compactHeader && (
        <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-3">
          <div className="rounded-xl border border-slate-700/70 bg-[#0F172A]/90 px-3.5 py-2.5">
            <div className="text-xs font-medium text-slate-300">
              {activeModeInfo.label}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {activeModeInfo.caption}
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-700/70 bg-[#0F172A]/90 px-3.5 py-2 text-[11px] text-slate-300">
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-400" />
              P-Type (Holes h⁺)
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-400" />
              N-Type (Electrons e⁻)
            </span>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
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
          <div className="pointer-events-auto flex w-full max-w-xl flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-[#0F172A]/92 p-1.5 shadow-xl">
            <div
              className="flex flex-wrap items-center gap-1"
              role="group"
              aria-label="Semiconductor junction physics mode"
            >
              {MODE_LABELS.map((item) => {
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

            <div className="flex items-center gap-1 border-l border-slate-700/70 pl-2">
              <button
                type="button"
                onClick={() => setExploded((v) => !v)}
                aria-pressed={exploded}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                  exploded
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
                title="Separate P and N semiconductor blocks"
              >
                <Layers className="h-3.5 w-3.5" />
                Explode
              </button>

              <button
                type="button"
                onClick={() => {
                  cameraResetRequestedRef.current = true;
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
