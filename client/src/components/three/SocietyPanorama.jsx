import { Suspense, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Html, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import SceneEnv from './SceneEnv';
import { TowerBody, footprintShape, storeyY } from './BuildingTower3D';
import { PALETTES } from './facade';
import { assetUrl } from '../../api/client';

const GAP = 18; // m between towers

/** Static, shadow-casting clone of a Blender tower (JK Residency) for the site view. */
function ModelBuilding({ url }) {
  const { scene } = useGLTF(url);
  const root = useMemo(() => {
    const r = scene.clone(true);
    r.traverse((o) => {
      if (!o.isMesh) return;
      if (/glass/.test(o.material.name)) {
        o.material.transparent = true;
        o.material.depthWrite = false;
      } else {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return r;
  }, [scene]);
  return <primitive object={root} />;
}

/** Footprint size (m) + height of each tower, so they can be laid out side by side on one site. */
function towerInfo(b) {
  if (b.model_path && b.model_meta) {
    const s = b.model_meta.frame.metersPerUnit;
    const H = (b.model_meta.storeyHeight || 3) * (b.total_floors + 1) + 4.5;
    return { w: b.model_meta.frame.width * s, d: b.model_meta.frame.height * s, h: H, model: true };
  }
  const shape = footprintShape(b.footprint_geojson);
  const box = new THREE.Box2().setFromPoints(shape.getPoints());
  const size = box.getSize(new THREE.Vector2());
  const c = box.getCenter(new THREE.Vector2());
  return { w: size.x, d: size.y, cx: c.x, cz: -c.y, h: storeyY(b.total_floors) + 4, shape };
}

/**
 * Panoramic 3D site view of every tower in a society: Poly Haven sky panorama, lawn / paving / road,
 * trees, painted facades (Blender model for JK Residency). Auto-orbits; drag to look around; click a
 * tower (or its label) to open it.
 */
export default function SocietyPanorama({ society, onOpen, className = 'h-[460px] sm:h-[560px]' }) {
  const [hover, setHover] = useState(null);
  const layout = useMemo(() => {
    const items = society.buildings.map((b, i) => ({ b, i, ...towerInfo(b) }));
    const total = items.reduce((a, t) => a + t.w, 0) + GAP * Math.max(0, items.length - 1);
    let x = -total / 2;
    for (const [k, t] of items.entries()) {
      t.x = x + t.w / 2;
      t.z = items.length > 1 ? (k % 2 ? 7 : -7) : 0;
      t.rot = items.length > 1 ? (k % 2 ? -0.1 : 0.1) : 0;
      x += t.w + GAP;
    }
    const depth = Math.max(...items.map((t) => t.d)) + 16;
    const maxH = Math.max(...items.map((t) => t.h));
    return { items, width: total, depth, maxH };
  }, [society]);
  const span = Math.max(layout.width, layout.depth, 40);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl ${className}`}
      data-testid="society-panorama"
    >
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{
          position: [span * 0.55, layout.maxH * 0.9 + 12, span * 0.95],
          fov: 45,
          near: 0.5,
          far: 2000,
        }}
      >
        <SceneEnv radius={span * 0.6} site={[layout.width + 4, layout.depth]} />
        {layout.items.map((t) => (
          <group
            key={t.b.id}
            position={[t.x, 0, t.z]}
            rotation-y={t.rot}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHover(t.b.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHover(null);
              document.body.style.cursor = '';
            }}
            onClick={(e) => {
              e.stopPropagation();
              onOpen?.(t.b);
            }}
          >
            {t.model ? (
              <Suspense fallback={null}>
                <ModelBuilding url={assetUrl(t.b.model_path)} />
              </Suspense>
            ) : (
              <group position={[-t.cx, 0, -t.cz]}>
                <TowerBody
                  floors={Array.from({ length: t.b.total_floors }, (_, k) => ({
                    id: k,
                    level: k,
                    label: `Floor ${k}`,
                  }))}
                  shape={t.shape}
                  palette={PALETTES[t.b.id % PALETTES.length]}
                  onSelectFloor={() => onOpen?.(t.b)}
                />
              </group>
            )}
            <Html position={[0, t.h + 3, 0]} center zIndexRange={[20, 0]}>
              <button
                onClick={() => onOpen?.(t.b)}
                className={`whitespace-nowrap rounded-xl border px-3 py-1.5 text-left text-sm shadow-xl transition ${
                  hover === t.b.id
                    ? 'scale-110 border-gold bg-navy-900 text-white'
                    : 'border-white/20 bg-navy-900/85 text-slate-100'
                }`}
              >
                <span className="font-display text-base">{t.b.name}</span>
                <span className="block text-xs text-slate-300">
                  {t.b.total_floors} floors ·{' '}
                  <span className="text-status-available">{t.b.available_count} available</span>
                </span>
              </button>
            </Html>
          </group>
        ))}
        <OrbitControls
          makeDefault
          autoRotate
          autoRotateSpeed={0.35}
          enablePan={false}
          minDistance={span * 0.35}
          maxDistance={span * 2.2}
          minPolarAngle={0.2}
          maxPolarAngle={Math.PI / 2.08}
          target={[0, layout.maxH * 0.3, 0]}
        />
      </Canvas>
      <p className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/55 px-2 py-0.5 text-[10px] text-slate-200">
        Site panorama · sky: Poly Haven (CC0) · drag to look around · click a tower to open it
      </p>
    </div>
  );
}
