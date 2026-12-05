import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Combine,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { createProceduralTextures } from '../physics/semiconductorMaterials';
import {
  buildJunctionBuilderAssembly,
  type JunctionBuilderState,
  type JunctionFocusProcess,
} from '../physics/junctionBuilderAssembly';

interface JunctionBuilderScene3DProps {
  builderState: JunctionBuilderState;
  onAddP: () => void;
  onAddN: () => void;
  onJoin: () => void;
  onReset: () => void;
  onFocusChange: (focus: JunctionFocusProcess) => void;
}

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

export function JunctionBuilderScene3D({
  builderState,
  onAddP,
  onAddN,
  onJoin,
  onReset,
  onFocusChange,
}: JunctionBuilderScene3DProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<JunctionBuilderState>(builderState);
  const cameraResetRef = useRef<boolean>(false);

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    stateRef.current = builderState;
  }, [builderState]);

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
    const defaultCamPos = new THREE.Vector3(0.35, 2.8, 6.45);
    const defaultTarget = new THREE.Vector3(0, 1.05, 0);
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
    keyLight.position.set(4.5, 7.8, 5.5);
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

    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85));

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.3);
    rimLight.position.set(-5.0, 3.8, -4.5);
    scene.add(rimLight);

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

    const assembly = buildJunctionBuilderAssembly(textures, isSoftwareGl);
    scene.add(assembly.root);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.5;
    controls.maxDistance = 12.0;
    controls.minPolarAngle = 0.3;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.autoRotate = !isSoftwareGl && !prefersReducedMotion;
    controls.autoRotateSpeed = 0.35;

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

      assembly.update(dt, elapsed, stateRef.current);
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

  const stageStatus = !builderState.hasP && !builderState.hasN
    ? {
        title: 'Blank Stage Ready',
        subtitle: 'Click P and N buttons below to bring semiconductors onto stage',
      }
    : !builderState.joined
    ? {
        title:
          builderState.hasP && builderState.hasN
            ? 'P-Type & N-Type Ready'
            : builderState.hasP
            ? 'P-Type Placed on Stage'
            : 'N-Type Placed on Stage',
        subtitle:
          builderState.hasP && builderState.hasN
            ? 'Click Join P–N to form the junction and depletion region'
            : 'Click the remaining semiconductor button, then click Join',
      }
    : {
        title: 'P–N Junction Formed',
        subtitle:
          'Holes & electrons diffuse → Depletion & E-Field form → Drift balances Diffusion',
      };

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-slate-700/60 bg-[#0B101B]">
      <div
        ref={canvasMountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D P-N Junction Builder Stage"
      />

      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B101B] p-6 text-center">
          <p className="font-display text-lg font-semibold text-slate-100">
            3D Viewport Unavailable
          </p>
          <p className="mt-2 max-w-sm text-sm text-slate-400">
            WebGL rendering was interrupted. Reload to restore the P–N junction
            builder.
          </p>
        </div>
      )}

      {/* Top HUD Legend */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-3">
        <div className="rounded-xl border border-slate-700/70 bg-[#0F172A]/90 px-3.5 py-2">
          <div className="text-xs font-medium text-slate-200">
            {stageStatus.title}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {stageStatus.subtitle}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-700/70 bg-[#0F172A]/90 px-3.5 py-2 text-[11px] text-slate-300">
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
            Holes (h⁺)
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="inline-block h-2 w-2 rounded-full bg-sky-400" />
            Electrons (e⁻)
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap text-emerald-300">
            Diffusion
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap text-purple-300">
            Drift
          </span>
        </div>
      </div>

      {/* Collapsible Bottom Interactive Builder Dock */}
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
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onAddP}
                disabled={builderState.hasP}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  builderState.hasP
                    ? 'bg-amber-400/25 text-amber-200 border border-amber-400/50'
                    : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                }`}
              >
                {builderState.hasP ? 'P-Type Added' : '+ P-Type'}
              </button>

              <button
                type="button"
                onClick={onAddN}
                disabled={builderState.hasN}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                  builderState.hasN
                    ? 'bg-sky-400/25 text-sky-200 border border-sky-400/50'
                    : 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                }`}
              >
                {builderState.hasN ? 'N-Type Added' : '+ N-Type'}
              </button>

              <button
                type="button"
                onClick={onJoin}
                disabled={
                  !builderState.hasP ||
                  !builderState.hasN ||
                  builderState.joined
                }
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                  builderState.joined
                    ? 'bg-emerald-400/25 text-emerald-200 border border-emerald-400/50'
                    : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500'
                }`}
              >
                <Combine className="h-3.5 w-3.5" />
                {builderState.joined ? 'Junction Joined' : 'Join P & N'}
              </button>
            </div>

            {builderState.joined && (
              <div
                className="flex items-center gap-1 border-l border-slate-700/70 pl-2"
                role="group"
                aria-label="Highlight junction physics process"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'diffusion', label: 'Diffusion' },
                    { id: 'depletion', label: 'Depletion' },
                    { id: 'drift', label: 'Drift' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onFocusChange(item.id)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      builderState.focus === item.id
                        ? 'bg-slate-200 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1 border-l border-slate-700/70 pl-2">
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
                title="Clear back to blank stage"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>

              <button
                type="button"
                onClick={() => {
                  cameraResetRef.current = true;
                }}
                className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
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
