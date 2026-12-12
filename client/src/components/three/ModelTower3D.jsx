import { Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import SceneEnv from './SceneEnv';
import { CameraRig, FlatOverlay, polygonCentroid } from './interior';
import { assetUrl } from '../../api/client';

const LIFT = 9; // m: storeys above the opened one lift by this much
const DRAWER = 11; // m: the opened storey slides out of the building (toward +z / south)
const POP = 0.6; // m: and rises a little
const WALL_TOP = 2.8; // m: wall height above the finished floor (Blender build)
const GLASS = /glass/;

/** Parse g.flat polygons from a floor SVG (plan frame units). */
export function flatPolygonsFromSvg(svgText) {
  if (!svgText) return [];
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  return [...doc.querySelectorAll('.flat')]
    .map((g) => {
      const poly = g.querySelector('polygon');
      if (!poly) return null;
      const nums = poly
        .getAttribute('points')
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      const pts = [];
      for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
      return { id: g.id, pts };
    })
    .filter(Boolean);
}

/** svg id → furniture/view key of the brochure layout (flat-301 → "01", flat-G01 → "S1"). */
export function flatKey(svgId) {
  if (!svgId) return null;
  return /^flat-G0/.test(svgId) ? `S${svgId.slice(-1)}` : svgId.slice(-2);
}

function easeTo(obj, key, target, dt, speed = 4) {
  obj[key] += (target - obj[key]) * Math.min(1, dt * speed);
}

/** The furnished interior (Blender GLB) of one floor type, cloned for this canvas. */
function Interior({ url }) {
  const { scene } = useGLTF(url);
  const root = useMemo(() => {
    const r = scene.clone(true);
    r.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (GLASS.test(m.name)) {
          m.transparent = true;
          m.depthWrite = false;
        }
        if (m.map) m.map.anisotropy = 8;
      });
    });
    return r;
  }, [scene]);
  return <primitive object={root} />;
}

function Building({
  url,
  meta,
  floors,
  selectedFloor,
  hoverLevel,
  setHoverLevel,
  onSelectFloor,
  mode,
  overlay,
}) {
  const { scene } = useGLTF(url);
  const H = meta.storeyHeight || 3;
  // per-instance clone with per-storey material copies (so hover tint / fading affects one storey only)
  const { root, storeys } = useMemo(() => {
    const root = scene.clone(true);
    const storeys = [];
    root.traverse((o) => {
      if (/^L\d+$/.test(o.name)) {
        const n = Number(o.name.slice(1));
        const level = meta.extraNodes?.[o.name] ?? n;
        storeys.push({ node: o, n, level, baseY: o.position.y, baseZ: o.position.z });
      }
      if (o.isMesh) {
        o.material = o.material.clone();
        const name = o.material.name || '';
        if (o.material.map) o.material.map.anisotropy = 8;
        if (/^plan_/.test(name)) {
          o.material.alphaTest = 0.5;
          o.material.transparent = false;
          o.receiveShadow = true;
        } else if (GLASS.test(name)) {
          o.material.transparent = true;
          o.material.depthWrite = false;
          o.material.envMapIntensity = 1.5;
          o.userData.glass = true;
        } else {
          o.castShadow = true;
          o.receiveShadow = true;
        }
        o.userData.baseOpacity = o.material.opacity;
      }
    });
    storeys.sort((a, b) => a.n - b.n);
    return { root, storeys };
  }, [scene, meta]);

  const selLevel = selectedFloor?.level ?? null;
  const isolate = mode === 'isolate' || mode === 'inside';
  const inside = mode === 'inside';
  const floorByLevel = useMemo(() => new Map(floors.map((f) => [f.level, f])), [floors]);

  // animate explode / drawer / isolation every frame
  useFrame((_, dt) => {
    for (const s of storeys) {
      const opened = selLevel != null && s.n === selLevel;
      const above = selLevel != null && s.n > selLevel;
      const ceiling = inside && s.n === selLevel + 1;
      const lift = above && !inside ? LIFT : 0;
      easeTo(s.node.position, 'y', s.baseY + lift + (opened && !inside ? POP : 0), dt);
      easeTo(s.node.position, 'z', s.baseZ + (opened && !isolate ? DRAWER : 0), dt);
      s.node.visible = !isolate || opened || ceiling;
      const hovered = hoverLevel === s.level && !opened;
      const fade = above && !inside ? 0.22 : 1;
      s.node.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        if (m.emissive && !o.userData.glass) {
          m.emissive.set(hovered ? '#d9a441' : '#000000');
          m.emissiveIntensity = hovered ? 0.3 : 0;
        }
        const target = o.userData.baseOpacity * fade;
        if (Math.abs(m.opacity - target) > 0.005) {
          m.transparent = true;
          m.depthWrite = fade === 1 && !o.userData.glass;
          m.opacity = THREE.MathUtils.lerp(m.opacity, target, Math.min(1, dt * 5));
        } else if (fade === 1 && !o.userData.glass && m.transparent) {
          m.opacity = 1;
          m.transparent = false;
          m.depthWrite = true;
        }
      });
    }
  });

  const levelOf = (obj) => {
    let o = obj;
    while (o && !/^L\d+$/.test(o.name)) o = o.parent;
    if (!o) return null;
    return meta.extraNodes?.[o.name] ?? Number(o.name.slice(1));
  };
  const opened = storeys.find((s) => s.n === selLevel);
  const hoverFloor = hoverLevel != null ? floorByLevel.get(hoverLevel) : null;
  const hoverStorey = storeys.find((s) => s.level === hoverLevel);
  const plan = selLevel != null ? meta.levelPlans?.[selLevel] : null;
  const interiorUrl = plan && meta.interiors?.[plan] ? assetUrl(meta.interiors[plan]) : null;

  return (
    <group>
      <primitive
        object={root}
        onPointerMove={(e) => {
          const lvl = levelOf(e.object);
          if (lvl === selLevel || inside) return; // let the flat overlay handle the opened storey
          e.stopPropagation();
          if (lvl != null) {
            setHoverLevel(lvl);
            document.body.style.cursor = 'pointer';
          } else setHoverLevel(null);
        }}
        onPointerOut={() => {
          setHoverLevel(null);
          document.body.style.cursor = '';
        }}
        onClick={(e) => {
          const lvl = levelOf(e.object);
          if (lvl == null || lvl === selLevel || inside) return;
          e.stopPropagation();
          const f = floorByLevel.get(lvl);
          if (f) onSelectFloor(f);
        }}
      />
      {opened && (
        <FollowStorey storey={opened}>
          {interiorUrl && (
            <Suspense fallback={null}>
              <Interior url={interiorUrl} />
            </Suspense>
          )}
          {overlay && !inside && <FlatOverlay {...overlay} wallTop={WALL_TOP} />}
        </FollowStorey>
      )}
      {hoverFloor && hoverStorey && (
        <Html
          position={[
            0,
            hoverStorey.node.position.y + H / 2,
            (meta.frame.height * meta.frame.metersPerUnit) / 2 + 1,
          ]}
          center
          zIndexRange={[20, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="whitespace-nowrap rounded-lg border border-gold/60 bg-navy-900/95 px-3 py-1.5 text-sm font-semibold text-white shadow-xl">
            {hoverFloor.label} ·{' '}
            <span className="text-status-available">{hoverFloor.available} available</span>
          </div>
        </Html>
      )}
    </group>
  );
}

/** Wide lens when standing inside a flat, normal lens otherwise (eased). */
function Lens({ fov }) {
  const camera = useThree((st) => st.camera);
  useFrame((_, dt) => {
    if (Math.abs(camera.fov - fov) < 0.05) return;
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
  });
  return null;
}

/** A group that tracks the (animating) storey node, for things placed on the opened floor. */
function FollowStorey({ storey, children }) {
  const ref = useRef();
  useFrame(() => {
    if (ref.current) ref.current.position.copy(storey.node.position);
  });
  return <group ref={ref}>{children}</group>;
}

/**
 * The JK Residency tower built in Blender. Click a storey: it slides out of the building like a drawer
 * (storeys above lift away), showing its painted walls, floor finishes and furniture; flats are outlined
 * in their availability colour and clickable. mode: 'tower' (drawer), 'isolate' (just that floor),
 * 'inside' (eye level in the selected flat's living room, looking at its balcony/windows).
 */
export default function ModelTower3D({
  url,
  meta,
  floors = [],
  selectedFloor = null,
  onSelectFloor = () => {},
  planSvg,
  flats = [],
  selectedSvgId,
  onSelectFlat,
  onUnmapped,
  isolate = false,
  inside = false,
  autoRotate = false,
  shift = 0, // fraction of the tower length to shift the default framing (leaves room for an overlay)
  className = 'h-[560px]',
}) {
  const [hoverLevel, setHoverLevel] = useState(null);
  const H = meta.storeyHeight || 3;
  const s = meta.frame.metersPerUnit;
  const L = meta.frame.width * s;
  const W = meta.frame.height * s;
  const sel = selectedFloor && selectedFloor.level >= 0 ? selectedFloor : null;
  const plan = sel ? meta.levelPlans?.[sel.level] : null;
  const key = flatKey(selectedSvgId);
  const view = plan && key ? meta.views?.[plan]?.[key] : null;
  const mode = sel ? (inside && view?.eye ? 'inside' : isolate ? 'isolate' : 'tower') : 'tower';
  const levelY = sel ? sel.level * H + (mode === 'inside' ? 0 : POP) : 0;
  const zOff = mode === 'tower' && sel ? DRAWER : 0;

  // flat outlines in metres (plan frame units → storey-local x/z)
  const polygons = useMemo(
    () =>
      flatPolygonsFromSvg(planSvg).map((p) => ({
        id: p.id,
        pts: p.pts.map(([u, v]) => [
          (u - meta.frame.width / 2) * s,
          (v - meta.frame.height / 2) * s,
        ]),
      })),
    [planSvg, meta, s]
  );
  const selPoly = polygons.find((p) => p.id === selectedSvgId);

  let goal;
  if (!sel) goal = [L * (0.78 - shift), 30, L * 1.0, -L * shift, 9, 0];
  else if (mode === 'inside') {
    // orbit target just ahead of the eye: dragging looks around the room
    const [ex, ez] = view.eye;
    const len = Math.hypot(view.look[0] - ex, view.look[1] - ez) || 1;
    const [dx, dz] = [(view.look[0] - ex) / len, (view.look[1] - ez) / len];
    goal = [
      ex - dx * 0.3,
      levelY + 1.5,
      ez - dz * 0.3,
      ex + dx * 0.5,
      levelY + 1.42,
      ez + dz * 0.5,
    ];
  } else if (selPoly) {
    const [cx, cz] = polygonCentroid(selPoly.pts);
    goal = [cx + 4, levelY + 15, cz + zOff + 13, cx, levelY + 0.5, cz + zOff];
  } else if (mode === 'isolate') goal = [0, levelY + L * 0.55, W * 1.45, 0, levelY, 0];
  else goal = [L * 0.42, levelY + 27, zOff + W / 2 + 42, 0, levelY - 1, zOff * 0.55];

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl ${className}`}
      data-testid={isolate || inside ? 'plan-3d' : 'tower-3d'}
    >
      <Canvas
        shadows
        dpr={[1, 1.75]}
        gl={{ toneMappingExposure: 0.9 }}
        camera={{ position: goal.slice(0, 3), fov: 42, near: 0.1, far: 1200 }}
      >
        <SceneEnv radius={L * 0.75} site={[L + 6, W + 10]} trees={mode !== 'inside'} />
        <Suspense
          fallback={
            <Html center>
              <span className="text-sm text-slate-700">Loading 3D model…</span>
            </Html>
          }
        >
          <Building
            url={assetUrl(url)}
            meta={meta}
            floors={floors}
            selectedFloor={sel}
            hoverLevel={hoverLevel}
            setHoverLevel={setHoverLevel}
            onSelectFloor={onSelectFloor}
            mode={mode}
            overlay={sel ? { polygons, flats, selectedSvgId, onSelectFlat, onUnmapped } : null}
          />
        </Suspense>
        <OrbitControls
          makeDefault
          enablePan
          autoRotate={autoRotate && !sel}
          autoRotateSpeed={0.45}
          minDistance={mode === 'inside' ? 0.2 : 4}
          maxDistance={L * 2.6}
          maxPolarAngle={Math.PI / 2.04}
        />
        <CameraRig goal={goal} />
        <Lens fov={mode === 'inside' ? 72 : 42} />
        {mode === 'inside' && (
          // ceiling lights for the flat we are standing in (the sun is blocked by the storey above)
          <>
            <pointLight
              position={[goal[0], levelY + 2.6, goal[2]]}
              intensity={9}
              distance={12}
              decay={1.4}
              color="#ffe6c4"
            />
            <pointLight
              position={[
                goal[3] * 0.5 + view.look[0] * 0.5,
                levelY + 2.6,
                goal[5] * 0.5 + view.look[1] * 0.5,
              ]}
              intensity={6}
              distance={10}
              decay={1.4}
              color="#fff1dd"
            />
          </>
        )}
      </Canvas>
      <p className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/55 px-2 py-0.5 text-[10px] text-slate-200">
        Built in Blender from the GenX brochure plans · painted facade, floor finishes and furniture
        · drag to orbit · scroll to zoom
      </p>
    </div>
  );
}
