import { Suspense, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import * as THREE from 'three';
import SceneEnv from './SceneEnv';
import { STATUS_COLORS } from '../../utils/format';
import { FINISH, cubicasaKind, furnishRoom, inscribedRect } from '../../utils/furnish';
import { FinishFloors, FlatOverlay, FurnitureSet, useFurnitureLibrary } from './interior';

const S = 0.05; // svg units → scene units
const WALL_H = 55; // svg units (scaled by S)

/**
 * Parse a floor-plate SVG with SVGLoader and classify every path:
 * walls (class*="Wall") are extruded, rooms (class^="Space") become coloured floor polygons,
 * everything inside g.flat carries the flat id so clicks map back to the database row.
 */
export function buildPlanMeshes(svgText) {
  const data = new SVGLoader().parse(svgText);
  const viewBox = (data.xml?.getAttribute?.('viewBox') || '0 0 1200 780')
    .split(/[\s,]+/)
    .map(Number);
  const items = [];
  for (const path of data.paths) {
    const node = path.userData?.node;
    if (!node || node.tagName === 'line' || node.closest?.('.flat-label, .compass, text')) continue;
    const cls = node.getAttribute('class') || '';
    const flatEl = node.closest?.('.flat');
    const flatId = flatEl?.getAttribute('id') || null;
    let kind = null;
    if (/\bWall\b/.test(cls)) kind = 'wall';
    else if (/^Space\b/.test(cls)) kind = 'room';
    else if (cls.includes('flat-bg')) kind = 'base';
    else if (node.closest?.('.corridor, .core'))
      kind = node.closest('.lift') ? 'lift' : node.closest('.stair') ? 'stair' : 'corridor';
    else if (cls.includes('plate')) kind = 'plate';
    if (!kind) continue;
    const shapes = SVGLoader.createShapes(path);
    if (!shapes.length) continue;
    items.push({ kind, flatId, shapes, cls });
  }
  return { items, width: viewBox[2], height: viewBox[3] };
}

/** SVG shape → polygon in scene metres (x right, z down the plan), matching the group transform below. */
const toMetres = (shape, plan) =>
  shape.getPoints(4).map((p) => [p.x * S - (plan.width * S) / 2, p.y * S - (plan.height * S) / 2]);

/**
 * Rooms → floor finishes + furniture (same rules and Blender library as JK Residency), flats → outlines.
 * CubiCasa rooms carry their type in the class ("Space Bedroom"), so each one is furnished from its
 * largest inscribed rectangle.
 */
function usePlanInterior(plan) {
  return useMemo(() => {
    if (!plan) return { finishes: [], items: [], flats: [] };
    const finishes = [];
    const items = [];
    const flats = new Map();
    for (const it of plan.items) {
      if (it.kind === 'base' && it.flatId) {
        const pts = toMetres(it.shapes[0], plan);
        if (!flats.has(it.flatId)) flats.set(it.flatId, { id: it.flatId, pts });
      }
      if (it.kind !== 'room') continue;
      const kind = cubicasaKind(it.cls);
      for (const shape of it.shapes) {
        const poly = toMetres(shape, plan);
        if (poly.length < 3) continue;
        finishes.push({ poly, material: FINISH[kind] || 'finish_marble' });
        const rect = inscribedRect(poly, 0.1);
        items.push(...furnishRoom({ kind, rect, sides: {} }));
      }
    }
    return { finishes, items, flats: [...flats.values()] };
  }, [plan]);
}

function Furnished({ interior }) {
  const library = useFurnitureLibrary();
  return (
    // rooms sit above the floor plate (0.025 m) and corridor bands (0.075 m)
    <group position-y={0.08}>
      <FinishFloors finishes={interior.finishes} library={library} y={0.005} />
      <FurnitureSet items={interior.items} library={library} />
    </group>
  );
}

function PlanMesh({ item, color, hovered, selected, onHover, onClick }) {
  const depth = {
    wall: WALL_H,
    room: 2,
    base: 1,
    corridor: 1,
    stair: 12,
    lift: WALL_H,
    plate: 0.5,
  }[item.kind];
  const z = { wall: 2, room: 1, base: 0.5, corridor: 0.5, stair: 1, lift: 1, plate: 0 }[item.kind];
  const geo = useMemo(
    () => new THREE.ExtrudeGeometry(item.shapes, { depth, bevelEnabled: false, curveSegments: 4 }),
    [item, depth]
  );
  const matColor =
    item.kind === 'wall'
      ? '#f1ece3'
      : item.kind === 'room' || item.kind === 'base'
        ? color
        : item.kind === 'lift'
          ? '#d9a441'
          : item.kind === 'plate'
            ? '#13233a'
            : '#2b3f5c';
  const glow = item.flatId && (hovered || selected);
  return (
    <mesh
      geometry={geo}
      position-z={z}
      castShadow={item.kind === 'wall'}
      receiveShadow={item.kind !== 'base'}
      onPointerOver={item.flatId ? (e) => (e.stopPropagation(), onHover(item.flatId)) : undefined}
      onPointerOut={item.flatId ? () => onHover(null) : undefined}
      onClick={item.flatId ? (e) => (e.stopPropagation(), onClick(item.flatId)) : undefined}
    >
      <meshStandardMaterial
        color={matColor}
        side={THREE.DoubleSide}
        roughness={item.kind === 'wall' ? 0.8 : 0.6}
        transparent={item.kind === 'base'}
        opacity={item.kind === 'base' ? 0.35 : 1}
        emissive={glow ? '#d9a441' : '#000000'}
        emissiveIntensity={glow ? (selected ? 0.35 : 0.22) : 0}
      />
    </mesh>
  );
}

export default function FloorPlan3D({
  svgText,
  flats = [],
  selectedSvgId,
  onSelectFlat,
  className = 'h-[600px]',
}) {
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState(null);
  const [hover, setHover] = useState(null);
  const bySvgId = useMemo(() => new Map(flats.map((f) => [f.svg_element_id, f])), [flats]);
  const interior = usePlanInterior(plan);

  useEffect(() => {
    try {
      setPlan(buildPlanMeshes(svgText));
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, [svgText]);

  useEffect(() => () => (document.body.style.cursor = ''), []);

  if (error)
    return <div className="card p-6 text-sm text-red-300">Could not build 3D plan: {error}</div>;
  if (!plan) return null;
  const w = plan.width * S;

  const meshes = (kinds) => (
    <group
      rotation-x={Math.PI / 2}
      scale={[S, S, -S]}
      position={[(-plan.width * S) / 2, 0, (-plan.height * S) / 2]}
    >
      {plan.items
        .filter((item) => kinds.includes(item.kind))
        .map((item, i) => {
          const flat = item.flatId ? bySvgId.get(item.flatId) : null;
          const color = flat ? STATUS_COLORS[flat.status] : item.flatId ? '#ef4444' : '#8fa3bf';
          return (
            <PlanMesh
              key={i}
              item={item}
              color={color}
              hovered={hover === item.flatId}
              selected={selectedSvgId === item.flatId}
              onHover={setHover}
              onClick={(id) => {
                const f = bySvgId.get(id);
                if (f) onSelectFlat?.(f);
              }}
            />
          );
        })}
    </group>
  );

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl ${className}`}
      data-testid="plan-3d"
    >
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [w * 0.12, w * 0.62, w * 0.55], fov: 42 }}
      >
        <SceneEnv radius={w * 0.6} trees={false} ground={false} />
        {/* rotate SVG (x right, y down) into the ground plane; extrusions point up */}
        {meshes(['wall', 'corridor', 'stair', 'lift', 'plate'])}
        <Suspense fallback={meshes(['room'])}>
          <Furnished interior={interior} />
        </Suspense>
        <FlatOverlay
          polygons={interior.flats}
          flats={flats}
          wallTop={WALL_H * S + 0.1}
          selectedSvgId={selectedSvgId}
          onSelectFlat={onSelectFlat}
        />
        <OrbitControls
          makeDefault
          enablePan
          minDistance={4}
          maxDistance={w * 1.6}
          maxPolarAngle={Math.PI / 2.1}
        />
      </Canvas>
      <p className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/55 px-2 py-0.5 text-[10px] text-slate-200">
        Furnished from the CubiCasa5K room types · furniture &amp; finishes built in Blender · drag
        to orbit · scroll to zoom · click a flat
      </p>
    </div>
  );
}
