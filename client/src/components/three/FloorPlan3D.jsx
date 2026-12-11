import { useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import * as THREE from 'three';
import SceneEnv from './SceneEnv';
import { STATUS_COLORS } from '../../utils/format';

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
      ? '#e9e4da'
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
  className = 'h-[560px]',
}) {
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState(null);
  const [hover, setHover] = useState(null);
  const bySvgId = useMemo(() => new Map(flats.map((f) => [f.svg_element_id, f])), [flats]);

  useEffect(() => {
    try {
      setPlan(buildPlanMeshes(svgText));
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, [svgText]);

  useEffect(() => () => (document.body.style.cursor = ''), []);
  useEffect(() => {
    document.body.style.cursor = hover ? 'pointer' : '';
  }, [hover]);

  if (error)
    return <div className="card p-6 text-sm text-red-300">Could not build 3D plan: {error}</div>;
  if (!plan) return null;
  const hoveredFlat = hover && bySvgId.get(hover);
  const w = plan.width * S;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl ${className}`}
      data-testid="plan-3d"
    >
      <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, w * 0.75, w * 0.62], fov: 42 }}>
        <SceneEnv radius={w * 0.6} trees={false} ground={false} />
        {/* rotate SVG (x right, y down) into the ground plane; extrusions point up */}
        <group
          rotation-x={Math.PI / 2}
          scale={[S, S, -S]}
          position={[(-plan.width * S) / 2, 0, (-plan.height * S) / 2]}
        >
          {plan.items.map((item, i) => {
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
        {hoveredFlat && (
          <Html position={[0, 6, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <div className="whitespace-nowrap rounded-lg border border-gold/60 bg-navy-900/95 px-3 py-1.5 text-sm font-semibold text-white shadow-xl">
              {hoveredFlat.flat_number} · {hoveredFlat.bhk} BHK · {hoveredFlat.status}
            </div>
          </Html>
        )}
        <OrbitControls
          makeDefault
          enablePan
          minDistance={15}
          maxDistance={w * 1.6}
          maxPolarAngle={Math.PI / 2.15}
        />
      </Canvas>
      <p className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/50 px-2 py-0.5 text-[10px] text-slate-300">
        Drag to orbit · scroll to zoom · click a flat
      </p>
    </div>
  );
}
