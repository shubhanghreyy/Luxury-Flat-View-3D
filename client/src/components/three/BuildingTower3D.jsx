import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import SceneEnv from './SceneEnv';

const TARGET_EXTENT = 26; // footprint is normalised to this size (keeps the real OSM shape)
const STOREY = 3.4; // visual storey height in scene units
const SLAB = 0.35;

/** Build a THREE.Shape from the OSM footprint (local metres), centred and normalised. */
export function footprintShape(footprint) {
  let ring = footprint?.coordinates?.[0];
  if (!ring || ring.length < 4) ring = [[-15, -10], [15, -10], [15, 10], [-15, 10], [-15, -10]];
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
  const k = TARGET_EXTENT / extent;
  const shape = new THREE.Shape();
  ring.forEach(([x, y], i) => {
    const px = (x - cx) * k;
    const py = (y - cy) * k;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  });
  return shape;
}

function Floor({ floor, index, shape, selected, hovered, onHover, onSelect, concrete }) {
  const glassGeo = useMemo(() => new THREE.ExtrudeGeometry(shape, { depth: STOREY - SLAB, bevelEnabled: false }), [shape]);
  const slabGeo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: SLAB, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.05, bevelSegments: 1 });
    return g;
  }, [shape]);
  const y = index * STOREY;
  const active = selected || hovered;
  const availability = floor.total ? floor.available / floor.total : 0;
  const glassColor = active ? '#d9a441' : new THREE.Color('#6f9bc9').lerp(new THREE.Color('#7fc8a0'), availability * 0.5);

  return (
    <group
      position-y={y}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(floor.id);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = '';
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(floor);
      }}
    >
      <mesh geometry={slabGeo} rotation-x={-Math.PI / 2} castShadow receiveShadow>
        <meshStandardMaterial map={concrete} color={active ? '#f3d699' : '#d8d4cc'} roughness={0.85} />
      </mesh>
      <mesh geometry={glassGeo} rotation-x={-Math.PI / 2} position-y={SLAB} castShadow>
        <meshStandardMaterial
          color={glassColor}
          emissive={active ? '#d9a441' : '#0b1626'}
          emissiveIntensity={active ? 0.45 : 0.15}
          metalness={0.6}
          roughness={0.12}
          transparent
          opacity={0.88}
          envMapIntensity={1.4}
        />
      </mesh>
      {hovered && (
        <Html position={[0, STOREY / 2, 0]} center distanceFactor={60} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="whitespace-nowrap rounded-lg border border-gold/60 bg-navy-900/95 px-3 py-1.5 text-sm font-semibold text-white shadow-xl">
            {floor.label} · <span className="text-status-available">{floor.available} available</span>
          </div>
        </Html>
      )}
    </group>
  );
}

function Roof({ shape, y }) {
  const geo = useMemo(() => new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false }), [shape]);
  return (
    <mesh geometry={geo} rotation-x={-Math.PI / 2} position-y={y} castShadow>
      <meshStandardMaterial color="#2a3a52" roughness={0.6} />
    </mesh>
  );
}

function useConcrete() {
  const tex = useTexture('/assets/textures/concrete_diff_1k.jpg', (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(0.08, 0.08);
    t.colorSpace = THREE.SRGBColorSpace;
  });
  return tex;
}

function ConcreteFloors(props) {
  const concrete = useConcrete();
  return <Floors {...props} concrete={concrete} />;
}

function Floors({ floors, shape, selectedFloorId, onSelectFloor, concrete }) {
  const [hoverId, setHoverId] = useState(null);
  return (
    <>
      {floors.map((f, i) => (
        <Floor
          key={f.id}
          floor={f}
          index={i}
          shape={shape}
          selected={f.id === selectedFloorId}
          hovered={f.id === hoverId}
          onHover={setHoverId}
          onSelect={onSelectFloor}
          concrete={concrete}
        />
      ))}
      <Roof shape={shape} y={floors.length * STOREY} />
    </>
  );
}

/** Animates the orbit target/camera height toward the selected floor. */
function CameraRig({ targetY, autoRotate }) {
  const controls = useThree((s) => s.controls);
  const camera = useThree((s) => s.camera);
  const goal = useRef(targetY);
  useEffect(() => {
    goal.current = targetY;
  }, [targetY]);
  useFrame((_, dt) => {
    if (!controls) return;
    const t = controls.target;
    const dy = (goal.current - t.y) * Math.min(1, dt * 3);
    if (Math.abs(dy) > 0.001) {
      t.y += dy;
      camera.position.y += dy;
      controls.update();
    }
    if (autoRotate) controls.update();
  });
  return null;
}

export default function BuildingTower3D({ floors = [], footprint, selectedFloorId, onSelectFloor = () => {}, autoRotate = false, interactive = true, className = 'h-[520px]' }) {
  const shape = useMemo(() => footprintShape(footprint), [footprint]);
  const sorted = useMemo(() => [...floors].sort((a, b) => a.level - b.level), [floors]);
  const height = sorted.length * STOREY;
  const selIndex = sorted.findIndex((f) => f.id === selectedFloorId);
  const targetY = selIndex >= 0 ? selIndex * STOREY + STOREY / 2 : height / 2;

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl ${className}`} data-testid="tower-3d">
      <Canvas shadows dpr={[1, 1.75]} camera={{ position: [38, height * 0.9 + 10, 42], fov: 40, near: 0.5, far: 600 }}>
        <SceneEnv radius={32} />
        <Suspense fallback={<Floors floors={sorted} shape={shape} selectedFloorId={selectedFloorId} onSelectFloor={onSelectFloor} />}>
          <ConcreteFloors floors={sorted} shape={shape} selectedFloorId={selectedFloorId} onSelectFloor={interactive ? onSelectFloor : () => {}} />
        </Suspense>
        <OrbitControls
          makeDefault
          enablePan={false}
          enableZoom={interactive}
          enableRotate={interactive}
          autoRotate={autoRotate}
          autoRotateSpeed={0.6}
          minDistance={25}
          maxDistance={110}
          minPolarAngle={0.25}
          maxPolarAngle={Math.PI / 2.1}
          target={[0, height / 2, 0]}
        />
        <CameraRig targetY={targetY} autoRotate={autoRotate} />
      </Canvas>
      {footprint?.source && (
        <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/50 px-2 py-0.5 text-[10px] text-slate-300">
          Footprint: {footprint.source} (© OpenStreetMap contributors, ODbL)
        </div>
      )}
    </div>
  );
}
