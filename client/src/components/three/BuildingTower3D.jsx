import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import SceneEnv from './SceneEnv';

const TARGET_EXTENT = 20; // footprint is normalised to this size (keeps the real OSM shape)
const STOREY = 3.4; // visual storey height in scene units
const SLAB = 0.3; // floor band, flush with the columns (no overhanging "shelves")
const INSET = 0.35; // glass curtain wall sits this far behind the slab edge
const GROUND_EXTRA = 1.2; // taller lobby storey

/** Curtain-wall texture: glass panes with mullions + a spandrel band (generated once, no download). */
let windowTex;
function windowTexture() {
  if (windowTex) return windowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#9fc3e6');
  grad.addColorStop(0.55, '#4f77a3');
  grad.addColorStop(1, '#2c4d74');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(255,255,255,0.18)'; // reflection streak
  g.beginPath();
  g.moveTo(18, 0);
  g.lineTo(46, 0);
  g.lineTo(10, 108);
  g.lineTo(0, 108);
  g.lineTo(0, 54);
  g.fill();
  g.fillStyle = '#d6d2ca'; // spandrel (bottom) + mullions
  g.fillRect(0, 108, 128, 20);
  g.fillRect(0, 0, 6, 128);
  g.fillRect(122, 0, 6, 128);
  g.fillRect(62, 0, 4, 108);
  windowTex = new THREE.CanvasTexture(c);
  windowTex.wrapS = windowTex.wrapT = THREE.RepeatWrapping;
  windowTex.colorSpace = THREE.SRGBColorSpace;
  windowTex.anisotropy = 4;
  return windowTex;
}

function scaledShape(shape, k) {
  const pts = shape.getPoints().map((p) => new THREE.Vector2(p.x * k, p.y * k));
  return new THREE.Shape(pts);
}

/** Columns at the footprint's real corners (turns > 25°), full building height. */
function Columns({ shape, height }) {
  const corners = useMemo(() => {
    const pts = shape.getPoints();
    if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-3) pts.pop();
    return pts.filter((p, i) => {
      const a = pts[(i - 1 + pts.length) % pts.length];
      const b = pts[(i + 1) % pts.length];
      const v1 = new THREE.Vector2().subVectors(p, a).normalize();
      const v2 = new THREE.Vector2().subVectors(b, p).normalize();
      return Math.acos(THREE.MathUtils.clamp(v1.dot(v2), -1, 1)) > 0.44;
    });
  }, [shape]);
  return corners.map((p, i) => (
    <mesh key={i} position={[p.x, height / 2, -p.y]} castShadow receiveShadow>
      <boxGeometry args={[0.7, height, 0.7]} />
      <meshStandardMaterial color="#e4ddd0" roughness={0.8} />
    </mesh>
  ));
}

/** Build a THREE.Shape from the OSM footprint (local metres), centred and normalised. */
export function footprintShape(footprint) {
  let ring = footprint?.coordinates?.[0];
  if (!ring || ring.length < 4)
    ring = [
      [-15, -10],
      [15, -10],
      [15, 10],
      [-15, 10],
      [-15, -10],
    ];
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const extent =
    Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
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

const storeyY = (index) => (index === 0 ? 0 : index * STOREY + GROUND_EXTRA);
const storeyH = (index) => (index === 0 ? STOREY + GROUND_EXTRA : STOREY);

function Floor({ floor, index, shape, selected, hovered, onHover, onSelect, concrete }) {
  const h = storeyH(index);
  const inset = useMemo(() => {
    const r = Math.max(...shape.getPoints().map((p) => Math.hypot(p.x, p.y))) || 1;
    return scaledShape(shape, 1 - INSET / r);
  }, [shape]);
  const glassGeo = useMemo(
    () => new THREE.ExtrudeGeometry(inset, { depth: h - SLAB, bevelEnabled: false }),
    [inset, h]
  );
  const slabGeo = useMemo(
    () => new THREE.ExtrudeGeometry(shape, { depth: SLAB, bevelEnabled: false }),
    [shape]
  );
  const tex = useMemo(() => {
    const t = windowTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(1 / 3.2, 1 / (h - SLAB)); // one bay ≈ 3.2 m wide, one pane per storey
    return t;
  }, [h]);
  const y = storeyY(index);
  const active = selected || hovered;
  const glassColor = active ? '#f3d18a' : index === 0 ? '#c9d8e6' : '#ffffff';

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
        <meshStandardMaterial
          map={concrete}
          color={active ? '#f3d699' : '#ece6dc'}
          roughness={0.85}
        />
      </mesh>
      <mesh geometry={glassGeo} rotation-x={-Math.PI / 2} position-y={SLAB} castShadow>
        <meshStandardMaterial
          map={tex}
          color={glassColor}
          emissive={active ? '#d9a441' : '#000000'}
          emissiveIntensity={active ? 0.35 : 0}
          metalness={0.35}
          roughness={0.18}
          envMapIntensity={1.2}
        />
      </mesh>
      {hovered && (
        <Html
          position={[0, h / 2, 0]}
          center
          distanceFactor={60}
          zIndexRange={[20, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="whitespace-nowrap rounded-lg border border-gold/60 bg-navy-900/95 px-3 py-1.5 text-sm font-semibold text-white shadow-xl">
            {floor.label} ·{' '}
            <span className="text-status-available">{floor.available} available</span>
          </div>
        </Html>
      )}
    </group>
  );
}

/** Roof slab + parapet + lift/stair core box: gives the tower a crown instead of a flat lid. */
function Roof({ shape, y }) {
  const geo = useMemo(
    () => new THREE.ExtrudeGeometry(shape, { depth: SLAB, bevelEnabled: false }),
    [shape]
  );
  const parapet = useMemo(() => {
    const outer = new THREE.Shape(shape.getPoints());
    const r = Math.max(...shape.getPoints().map((p) => Math.hypot(p.x, p.y))) || 1;
    outer.holes.push(
      new THREE.Path(
        scaledShape(shape, 1 - 0.3 / r)
          .getPoints()
          .reverse()
      )
    );
    return new THREE.ExtrudeGeometry(outer, { depth: 1.1, bevelEnabled: false });
  }, [shape]);
  return (
    <group position-y={y}>
      <mesh geometry={geo} rotation-x={-Math.PI / 2} castShadow receiveShadow>
        <meshStandardMaterial color="#d9d3c7" roughness={0.9} />
      </mesh>
      <mesh geometry={parapet} rotation-x={-Math.PI / 2} position-y={SLAB} castShadow>
        <meshStandardMaterial color="#ece6dc" roughness={0.85} />
      </mesh>
      <mesh position={[0, SLAB + 1.6, 0]} castShadow>
        <boxGeometry args={[5, 3.2, 3.6]} />
        <meshStandardMaterial color="#cfc6b6" roughness={0.85} />
      </mesh>
    </group>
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
      <Columns shape={shape} height={storeyY(floors.length)} />
      <Roof shape={shape} y={storeyY(floors.length)} />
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

export default function BuildingTower3D({
  floors = [],
  footprint,
  selectedFloorId,
  onSelectFloor = () => {},
  autoRotate = false,
  interactive = true,
  className = 'h-[520px]',
}) {
  const shape = useMemo(() => footprintShape(footprint), [footprint]);
  const sorted = useMemo(() => [...floors].sort((a, b) => a.level - b.level), [floors]);
  const height = storeyY(sorted.length);
  const selIndex = sorted.findIndex((f) => f.id === selectedFloorId);
  const targetY = selIndex >= 0 ? storeyY(selIndex) + STOREY / 2 : height / 2;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl ${className}`}
      data-testid="tower-3d"
    >
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [30, height * 0.8 + 8, 34], fov: 40, near: 0.5, far: 600 }}
      >
        <SceneEnv radius={32} />
        <Suspense
          fallback={
            <Floors
              floors={sorted}
              shape={shape}
              selectedFloorId={selectedFloorId}
              onSelectFloor={onSelectFloor}
            />
          }
        >
          <ConcreteFloors
            floors={sorted}
            shape={shape}
            selectedFloorId={selectedFloorId}
            onSelectFloor={interactive ? onSelectFloor : () => {}}
          />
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
