import { useEffect, useMemo, useState } from 'react';
import { Environment } from '@react-three/drei';
import * as THREE from 'three';

const HDRI = '/assets/hdri/potsdamer_platz_1k.hdr';

/** Checks once whether the Poly Haven HDRI was downloaded by the seed script. */
let hdriPromise;
function useHdriAvailable() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    hdriPromise ||= fetch(HDRI, { method: 'HEAD' })
      .then((r) => r.ok && !(r.headers.get('content-type') || '').includes('text/html'))
      .catch(() => false);
    hdriPromise.then(setOk);
  }, []);
  return ok;
}

/** Lighting + Poly Haven HDRI (CC0) + ground + procedural trees. */
export default function SceneEnv({ radius = 40, trees = true, ground = true }) {
  const hdri = useHdriAvailable();
  return (
    <>
      <color attach="background" args={['#0b1626']} />
      <fog attach="fog" args={['#0b1626', radius * 2.2, radius * 5]} />
      <hemisphereLight args={['#bcd3f0', '#1b2a1c', hdri ? 0.35 : 0.8]} />
      <directionalLight
        position={[radius * 0.8, radius * 1.4, radius * 0.6]}
        intensity={hdri ? 1.4 : 2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-radius}
        shadow-camera-right={radius}
        shadow-camera-top={radius}
        shadow-camera-bottom={-radius}
        shadow-camera-far={radius * 5}
        shadow-bias={-0.0005}
        shadow-normalBias={0.05}
      />
      {hdri && <Environment files={HDRI} />}
      {ground && <Ground radius={radius} />}
      {trees && <Trees radius={radius} />}
    </>
  );
}

function Ground({ radius }) {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.02} receiveShadow>
        <circleGeometry args={[radius * 1.6, 64]} />
        <meshStandardMaterial color="#1f3a2b" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0} receiveShadow>
        <ringGeometry args={[radius * 0.62, radius * 0.72, 64]} />
        <meshStandardMaterial color="#3a4658" roughness={0.9} />
      </mesh>
    </group>
  );
}

/** Low-poly trees placed on a ring (instanced for performance). */
function Trees({ radius }) {
  const { trunks, crowns } = useMemo(() => {
    const t = [];
    const c = [];
    const n = 22;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (i % 3) * 0.08;
      const r = radius * (0.82 + ((i * 37) % 10) / 45);
      const s = 0.8 + ((i * 53) % 7) / 10;
      t.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s });
    }
    t.forEach((p) => c.push(p));
    return { trunks: t, crowns: c };
  }, [radius]);
  const trunkRef = useInstances(trunks, (p, m) =>
    m.compose(
      new THREE.Vector3(p.x, 0.9 * p.s, p.z),
      new THREE.Quaternion(),
      new THREE.Vector3(p.s, p.s, p.s)
    )
  );
  const crownRef = useInstances(crowns, (p, m) =>
    m.compose(
      new THREE.Vector3(p.x, 2.6 * p.s, p.z),
      new THREE.Quaternion(),
      new THREE.Vector3(p.s, p.s, p.s)
    )
  );
  return (
    <group>
      <instancedMesh ref={trunkRef} args={[null, null, trunks.length]} castShadow>
        <cylinderGeometry args={[0.18, 0.25, 1.8, 6]} />
        <meshStandardMaterial color="#5b4030" />
      </instancedMesh>
      <instancedMesh ref={crownRef} args={[null, null, crowns.length]} castShadow>
        <icosahedronGeometry args={[1.3, 0]} />
        <meshStandardMaterial color="#3f7d4f" flatShading roughness={0.9} />
      </instancedMesh>
    </group>
  );
}

function useInstances(list, place) {
  const [ref, setRef] = useState(null);
  useEffect(() => {
    if (!ref) return;
    const m = new THREE.Matrix4();
    list.forEach((p, i) => {
      place(p, m);
      ref.setMatrixAt(i, m);
    });
    ref.instanceMatrix.needsUpdate = true;
  }, [ref, list, place]);
  return setRef;
}
