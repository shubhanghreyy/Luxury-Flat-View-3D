import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, Line, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { STATUS_COLORS, formatPrice, unitTypeLabel } from '../../utils/format';
import { ITEMS } from '../../utils/furnish';

export const LIBRARY_URL = '/models/furniture.glb';

/**
 * Furniture library built in Blender (server/seed/blender/blender_furniture.py).
 * Returns { items: Map(name → Object3D), materials: Map(name → Material) }.
 */
export function useFurnitureLibrary() {
  const { scene } = useGLTF(LIBRARY_URL);
  return useMemo(() => {
    const items = new Map();
    const materials = new Map();
    scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (m.map) m.map.anisotropy = 8;
          if (/glass/.test(m.name)) {
            m.transparent = true;
            m.depthWrite = false;
          }
          materials.set(m.name, m);
        });
      }
      if (o.parent === scene) {
        if (o.name.startsWith('swatch_')) return;
        items.set(o.name, o);
      }
    });
    return { items, materials };
  }, [scene]);
}

/** Furniture placements ({item, x, y, rot, w, d} in plan metres) as shared-geometry clones. */
export function FurnitureSet({ items: placements, library }) {
  const group = useMemo(() => {
    const g = new THREE.Group();
    for (const p of placements) {
      const src = library.items.get(p.item);
      const nominal = ITEMS[p.item];
      if (!src || !nominal) continue;
      const o = src.clone(true);
      o.position.set(p.x, 0, p.y);
      o.rotation.set(0, THREE.MathUtils.degToRad(p.rot), 0);
      o.scale.set(
        THREE.MathUtils.clamp(p.w / nominal[0], 0.4, 1.8),
        1,
        THREE.MathUtils.clamp(p.d / nominal[1], 0.4, 1.8)
      );
      g.add(o);
    }
    return g;
  }, [placements, library]);
  return <primitive object={group} />;
}

/** Floor finish polygons (plan metres) with world-space UVs (material.userData.tile metres per texture). */
export function FinishFloors({ finishes, library, y = 0.004 }) {
  const meshes = useMemo(
    () =>
      finishes
        .map((f, i) => {
          if (f.poly.length < 3) return null;
          const shape = new THREE.Shape(f.poly.map(([x, z]) => new THREE.Vector2(x, -z)));
          const geo = new THREE.ShapeGeometry(shape);
          const mat = library.materials.get(f.material) || library.materials.get('finish_marble');
          const tile = mat?.userData?.tile || 1.2;
          const pos = geo.attributes.position;
          const uv = new Float32Array(pos.count * 2);
          for (let k = 0; k < pos.count; k++) {
            uv[k * 2] = pos.getX(k) / tile;
            uv[k * 2 + 1] = pos.getY(k) / tile;
          }
          geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
          return { key: i, geo, mat };
        })
        .filter(Boolean),
    [finishes, library]
  );
  useEffect(() => () => meshes.forEach((m) => m.geo.dispose()), [meshes]);
  return meshes.map((m) => (
    <mesh
      key={m.key}
      geometry={m.geo}
      material={m.mat}
      rotation-x={-Math.PI / 2}
      position-y={y}
      receiveShadow
    />
  ));
}

const centroid = (pts) => {
  let a = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    const f = x1 * z2 - x2 * z1;
    a += f;
    cx += (x1 + x2) * f;
    cz += (z1 + z2) * f;
  }
  if (Math.abs(a) < 1e-9) return pts[0];
  return [cx / (3 * a), cz / (3 * a)];
};
export { centroid as polygonCentroid };

/**
 * Clickable flats on an opened floor: a status-coloured floor tint + outline at wall height + a label chip.
 * polygons: [{ id (svg id), pts: [[x, z] metres] }]
 */
export function FlatOverlay({
  polygons,
  flats,
  wallTop = 2.8,
  selectedSvgId,
  onSelectFlat,
  onUnmapped,
  labels = true,
}) {
  const [hover, setHover] = useState(null);
  const bySvgId = useMemo(() => new Map(flats.map((f) => [f.svg_element_id, f])), [flats]);
  const items = useMemo(
    () =>
      polygons.map((p) => {
        const shape = new THREE.Shape(p.pts.map(([x, z]) => new THREE.Vector2(x, -z)));
        const geo = new THREE.ShapeGeometry(shape);
        const [cx, cz] = centroid(p.pts);
        return {
          ...p,
          geo,
          cx,
          cz,
          line: [...p.pts, p.pts[0]].map(([x, z]) => [x, wallTop + 0.03, z]),
        };
      }),
    [polygons, wallTop]
  );
  useEffect(() => () => items.forEach((i) => i.geo.dispose()), [items]);
  useEffect(() => {
    document.body.style.cursor = hover ? 'pointer' : '';
    return () => (document.body.style.cursor = '');
  }, [hover]);
  return (
    <group>
      {items.map((it) => {
        const flat = bySvgId.get(it.id);
        const color = flat ? STATUS_COLORS[flat.status] : '#ef4444';
        const sel = selectedSvgId === it.id;
        const active = hover === it.id || sel;
        return (
          <group key={it.id}>
            <mesh
              geometry={it.geo}
              rotation-x={-Math.PI / 2}
              position-y={0.03}
              renderOrder={3}
              onPointerOver={(e) => (e.stopPropagation(), setHover(it.id))}
              onPointerOut={() => setHover((h) => (h === it.id ? null : h))}
              onClick={(e) => {
                e.stopPropagation();
                if (flat) onSelectFlat?.(flat);
                else onUnmapped?.(it.id);
              }}
            >
              <meshBasicMaterial
                color={sel ? '#d9a441' : color}
                transparent
                opacity={active ? 0.34 : 0.1}
                depthWrite={false}
              />
            </mesh>
            <Line
              points={it.line}
              color={sel ? '#d9a441' : color}
              lineWidth={active ? 4 : 2.2}
              transparent
              opacity={0.95}
            />
            {labels && (
              <Html
                position={[it.cx, wallTop + 0.9, it.cz]}
                center
                zIndexRange={[25, 0]}
                style={{ pointerEvents: 'none' }}
              >
                <div
                  className={`whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold shadow-lg transition ${
                    active
                      ? 'scale-110 border-gold bg-navy-900 text-white'
                      : 'border-white/20 bg-navy-900/80 text-slate-100'
                  }`}
                >
                  <span
                    className="mr-1.5 inline-block h-2 w-2 rounded-full"
                    style={{ background: color }}
                  />
                  {flat ? (
                    <>
                      {flat.flat_number} · {unitTypeLabel(flat)}
                      {active && (
                        <span className="ml-1.5 font-normal text-gold">
                          {formatPrice(flat.price_inr)} · {flat.status}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-red-200">{it.id} · not linked</span>
                  )}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}

/** Smoothly moves camera + orbit target to a goal [px,py,pz, tx,ty,tz] whenever the goal changes. */
export function CameraRig({ goal, speed = 3 }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const anim = useRef(0);
  const key = goal.map((v) => v.toFixed(2)).join(',');
  useEffect(() => {
    anim.current = 1.6;
  }, [key]);
  useFrame((_, dt) => {
    if (!controls || anim.current <= 0) return;
    anim.current -= dt;
    const k = Math.min(1, dt * speed);
    camera.position.lerp(new THREE.Vector3(goal[0], goal[1], goal[2]), k);
    controls.target.lerp(new THREE.Vector3(goal[3], goal[4], goal[5]), k);
    controls.update();
  });
  return null;
}
