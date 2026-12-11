import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import SceneEnv from './SceneEnv';
import { assetUrl } from '../../api/client';
import { STATUS_COLORS, formatPrice } from '../../utils/format';

const LIFT = 7.5; // m: storeys above the opened one lift by this much
const DRAWER = 5; // m: opened storey slides out of the building line (toward +z / south)
const POP = 0.6; // m: and rises a little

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

function easeTo(obj, key, target, dt, speed = 5) {
  obj[key] += (target - obj[key]) * Math.min(1, dt * speed);
  return Math.abs(target - obj[key]) > 0.001;
}

/** Translucent volume per flat on the opened storey; colour = DB status. */
function FlatVolumes({
  polygons,
  flats,
  frame,
  slabTop,
  wallH,
  selectedSvgId,
  onSelectFlat,
  onUnmapped,
}) {
  const [hover, setHover] = useState(null);
  const bySvgId = useMemo(() => new Map(flats.map((f) => [f.svg_element_id, f])), [flats]);
  const s = frame.metersPerUnit;
  const items = useMemo(
    () =>
      polygons.map((p) => {
        const shape = new THREE.Shape();
        p.pts.forEach(([u, v], i) => {
          const x = (u - frame.width / 2) * s;
          const z = (v - frame.height / 2) * s;
          if (i === 0) shape.moveTo(x, -z);
          else shape.lineTo(x, -z);
        });
        const geo = new THREE.ExtrudeGeometry(shape, { depth: wallH, bevelEnabled: false });
        const box = new THREE.Box3().setFromBufferAttribute(geo.attributes.position);
        const c = box.getCenter(new THREE.Vector3());
        return { id: p.id, geo, labelPos: [c.x, slabTop + wallH + 0.6, -c.y] };
      }),
    [polygons, frame, s, wallH, slabTop]
  );
  useEffect(() => () => items.forEach((i) => i.geo.dispose()), [items]);
  useEffect(() => {
    document.body.style.cursor = hover ? 'pointer' : '';
    return () => (document.body.style.cursor = '');
  }, [hover]);
  const hovered = hover && bySvgId.get(hover);
  return (
    <group>
      {items.map((it) => {
        const flat = bySvgId.get(it.id);
        const color = flat ? STATUS_COLORS[flat.status] : '#ef4444';
        const active = hover === it.id || selectedSvgId === it.id;
        return (
          <mesh
            key={it.id}
            geometry={it.geo}
            rotation-x={-Math.PI / 2}
            position-y={slabTop + 0.02}
            renderOrder={2}
            onPointerOver={(e) => (e.stopPropagation(), setHover(it.id))}
            onPointerOut={() => setHover((h) => (h === it.id ? null : h))}
            onClick={(e) => {
              e.stopPropagation();
              if (flat) onSelectFlat?.(flat);
              else onUnmapped?.(it.id);
            }}
          >
            <meshStandardMaterial
              color={selectedSvgId === it.id ? '#d9a441' : color}
              transparent
              opacity={active ? 0.5 : 0.24}
              depthWrite={false}
              emissive={active ? '#d9a441' : '#000000'}
              emissiveIntensity={active ? 0.25 : 0}
            />
          </mesh>
        );
      })}
      {hovered && (
        <Html
          position={items.find((i) => i.id === hover)?.labelPos}
          center
          zIndexRange={[30, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="whitespace-nowrap rounded-lg border border-gold/60 bg-navy-900/95 px-3 py-1.5 text-sm font-semibold text-white shadow-xl">
            {hovered.flat_number} · {hovered.bhk > 0 ? `${hovered.bhk} BHK` : 'Shop'} ·{' '}
            {hovered.status}
            <span className="ml-2 font-normal text-gold">{formatPrice(hovered.price_inr)}</span>
          </div>
        </Html>
      )}
      {hover && !hovered && (
        <Html
          position={items.find((i) => i.id === hover)?.labelPos}
          center
          style={{ pointerEvents: 'none' }}
        >
          <div className="whitespace-nowrap rounded-lg border border-red-400/60 bg-navy-900/95 px-3 py-1.5 text-sm text-red-200">
            Not linked to a flat yet
          </div>
        </Html>
      )}
    </group>
  );
}

function Building({
  url,
  meta,
  floors,
  selectedFloor,
  hoverLevel,
  setHoverLevel,
  onSelectFloor,
  isolate,
  overlay,
}) {
  const { scene } = useGLTF(url);
  const H = meta.storeyHeight || 3;
  // per-instance clone with per-storey material copies (so hover tint affects one storey only)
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
        if (/^(plan|soffit)_/.test(name)) {
          o.material.alphaTest = 0.5;
          o.material.transparent = false;
          o.material.side = THREE.DoubleSide;
          o.receiveShadow = true;
        } else if (name === 'glass') {
          o.material.transparent = true;
          o.material.opacity = 0.38;
          o.material.depthWrite = false;
          o.material.envMapIntensity = 1.6;
          o.material.metalness = 0.4;
          o.material.roughness = 0.08;
        } else {
          o.castShadow = true;
          o.receiveShadow = true;
        }
        o.userData.baseEmissive = o.material.emissive?.clone();
      }
    });
    storeys.sort((a, b) => a.n - b.n);
    return { root, storeys };
  }, [scene, meta]);

  const selLevel = selectedFloor?.level ?? null;
  const floorByLevel = useMemo(() => new Map(floors.map((f) => [f.level, f])), [floors]);

  // animate explode / drawer / isolation every frame
  useFrame((_, dt) => {
    for (const s of storeys) {
      const opened = selLevel != null && s.n === selLevel;
      const above = selLevel != null && s.n > selLevel;
      const targetY = s.baseY + (above ? LIFT : 0) + (opened ? POP : 0);
      const targetZ = s.baseZ + (opened && !isolate ? DRAWER : 0);
      easeTo(s.node.position, 'y', targetY, dt);
      easeTo(s.node.position, 'z', targetZ, dt);
      s.node.visible = !isolate || s.n === selLevel;
      const hovered = hoverLevel === s.level && !opened;
      s.node.traverse((o) => {
        if (!o.isMesh) return;
        if (o.material.name === 'glass') o.visible = !opened;
        if (o.material.emissive) {
          o.material.emissive.set(hovered ? '#d9a441' : '#000000');
          o.material.emissiveIntensity = hovered ? 0.35 : 0;
        }
        if (above && o.material.name !== 'glass') {
          o.material.transparent = true;
          o.material.opacity = THREE.MathUtils.lerp(
            o.material.opacity ?? 1,
            0.35,
            Math.min(1, dt * 4)
          );
        } else if (!/^(glass)$/.test(o.material.name) && o.material.opacity < 1) {
          o.material.opacity = THREE.MathUtils.lerp(o.material.opacity, 1, Math.min(1, dt * 4));
          if (o.material.opacity > 0.99) {
            o.material.opacity = 1;
            o.material.transparent = false;
          }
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

  return (
    <group>
      <primitive
        object={root}
        onPointerMove={(e) => {
          e.stopPropagation();
          const lvl = levelOf(e.object);
          if (lvl != null && lvl !== selLevel) {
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
          if (lvl == null || lvl === selLevel) return;
          e.stopPropagation();
          const f = floorByLevel.get(lvl);
          if (f) onSelectFloor(f);
        }}
      />
      {opened && overlay && (
        <group position={[0, 0, 0]}>
          <OpenedStoreyOverlay storey={opened} H={H} {...overlay} />
        </group>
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

/** Follows the opened storey (it animates), and renders the flat volumes on it. */
function OpenedStoreyOverlay({ storey, H, ...props }) {
  const ref = useRef();
  useFrame(() => {
    if (ref.current) {
      ref.current.position.y = storey.node.position.y;
      ref.current.position.z = storey.node.position.z;
    }
  });
  return (
    <group ref={ref}>
      <FlatVolumes slabTop={0.2} wallH={H - 0.45} {...props} />
    </group>
  );
}

/** Smoothly moves the camera when the opened storey changes; free orbit otherwise. */
function CameraRig({ goal }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const anim = useRef(0);
  const key = goal.join(',');
  useEffect(() => {
    anim.current = 1.4;
  }, [key]);
  useFrame((_, dt) => {
    if (!controls || anim.current <= 0) return;
    anim.current -= dt;
    const [px, py, pz, tx, ty, tz] = goal;
    const k = Math.min(1, dt * 3.2);
    camera.position.lerp(new THREE.Vector3(px, py, pz), k);
    controls.target.lerp(new THREE.Vector3(tx, ty, tz), k);
    controls.update();
  });
  return null;
}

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
  autoRotate = false,
  className = 'h-[560px]',
}) {
  const [hoverLevel, setHoverLevel] = useState(null);
  const H = meta.storeyHeight || 3;
  const L = meta.frame.width * meta.frame.metersPerUnit;
  const W = meta.frame.height * meta.frame.metersPerUnit;
  const polygons = useMemo(() => flatPolygonsFromSvg(planSvg), [planSvg]);
  const sel = selectedFloor && selectedFloor.level >= 0 ? selectedFloor : null;
  const levelY = sel ? sel.level * H + POP : 0;

  const goal = sel
    ? isolate
      ? [0, levelY + L * 0.95, W * 1.2, 0, levelY, 0]
      : [L * 0.55, levelY + 30, W + DRAWER + 46, 0, levelY + 1, DRAWER * 0.6]
    : [L * 0.9, 34, L * 1.15, 0, 9, 0];

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl ${className}`}
      data-testid={isolate ? 'plan-3d' : 'tower-3d'}
    >
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: goal.slice(0, 3), fov: 40, near: 0.5, far: 800 }}
      >
        <SceneEnv radius={L * 0.8} trees={!isolate} ground={!isolate} />
        <Suspense
          fallback={
            <Html center>
              <span className="text-sm text-slate-300">Loading 3D model…</span>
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
            isolate={isolate}
            overlay={
              sel
                ? { polygons, flats, frame: meta.frame, selectedSvgId, onSelectFlat, onUnmapped }
                : null
            }
          />
        </Suspense>
        <OrbitControls
          makeDefault
          enablePan
          autoRotate={autoRotate && !sel}
          autoRotateSpeed={0.5}
          minDistance={10}
          maxDistance={L * 2.4}
          maxPolarAngle={Math.PI / 2.08}
        />
        <CameraRig goal={goal} />
      </Canvas>
      <p className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/50 px-2 py-0.5 text-[10px] text-slate-300">
        3D model built in Blender from the GenX brochure plans · drag to orbit · scroll to zoom
      </p>
    </div>
  );
}
