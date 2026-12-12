import { useEffect, useMemo, useState } from 'react';
import { Environment } from '@react-three/drei';
import * as THREE from 'three';

export const SKY_HDRI = '/assets/hdri/sky_2k.hdr';
const TEX = '/assets/textures/';

/** Checks once per URL whether a seed-downloaded asset exists (the SPA fallback returns HTML for missing files). */
const probes = new Map();
export function useAssetAvailable(url) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!url) return undefined;
    if (!probes.has(url))
      probes.set(
        url,
        fetch(url, { method: 'HEAD' })
          .then((r) => r.ok && !(r.headers.get('content-type') || '').includes('text/html'))
          .catch(() => false)
      );
    let live = true;
    probes.get(url).then((v) => live && setOk(v));
    return () => {
      live = false;
    };
  }, [url]);
  return ok;
}

const texCache = new Map();
/** Tiling colour texture (null until loaded / when missing). `metres` = world size of one tile. */
export function useTiledTexture(name, metres) {
  const url = TEX + name;
  const ok = useAssetAvailable(url);
  const [tex, setTex] = useState(null);
  useEffect(() => {
    if (!ok) return undefined;
    if (!texCache.has(url))
      texCache.set(
        url,
        new THREE.TextureLoader().loadAsync(url).then((t) => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 8;
          return t;
        })
      );
    let live = true;
    texCache.get(url).then((base) => {
      if (!live) return;
      const t = base.clone();
      t.repeat.set(1 / metres, 1 / metres);
      t.needsUpdate = true;
      setTex(t);
    });
    return () => {
      live = false;
    };
  }, [ok, url, metres]);
  return tex;
}

/**
 * Daylight scene: Poly Haven sky panorama (CC0) as background + image-based light, a warm sun with soft
 * shadows, textured lawn / paving / road, and trees. `site` = [width, depth] of the paved plot (metres).
 */
export default function SceneEnv({
  radius = 40,
  trees = true,
  ground = true,
  site = null,
  interior = false,
}) {
  const sky = useAssetAvailable(SKY_HDRI);
  return (
    <>
      {sky ? (
        <Environment
          files={SKY_HDRI}
          background={!interior}
          environmentIntensity={interior ? 0.55 : 0.42}
        />
      ) : (
        <color attach="background" args={['#9fbfdc']} />
      )}
      {interior && <color attach="background" args={['#0b1626']} />}
      {!interior && <fog attach="fog" args={['#c9d7e3', radius * 5, radius * 14]} />}
      <hemisphereLight args={['#dfe9f5', '#6b5f4a', sky ? 0.25 : 0.9]} />
      <directionalLight
        position={[radius * 0.9, radius * 1.5, radius * 0.7]}
        color="#fff1dc"
        intensity={sky ? 2.6 : 2.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-radius * 1.3}
        shadow-camera-right={radius * 1.3}
        shadow-camera-top={radius * 1.3}
        shadow-camera-bottom={-radius * 1.3}
        shadow-camera-far={radius * 6}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      {ground && <Ground radius={radius} site={site} />}
      {trees && <Trees radius={radius} site={site} />}
    </>
  );
}

function roundedRect(w, d, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r);
  s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d);
  s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Shape geometry whose UVs are world metres (so a texture with repeat 1/m tiles at a real size). */
function worldUvShape(shape) {
  const g = new THREE.ShapeGeometry(shape, 24);
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i);
    uv[i * 2 + 1] = p.getY(i);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function Ground({ radius, site }) {
  const grass = useTiledTexture('grass_diff_1k.jpg', 4);
  const paving = useTiledTexture('paving_diff_1k.jpg', 2.5);
  const asphalt = useTiledTexture('asphalt_diff_1k.jpg', 6);
  const [w, d] = site || [radius * 1.1, radius * 1.1];
  const geos = useMemo(() => {
    const lawn = new THREE.Shape();
    lawn.absarc(0, 0, radius * 9, 0, Math.PI * 2, false);
    const plot = roundedRect(w + 10, d + 10, 4);
    const road = roundedRect(w + 26, d + 26, 9);
    road.holes.push(
      new THREE.Path(
        roundedRect(w + 18, d + 18, 6)
          .getPoints(24)
          .reverse()
      )
    );
    return { lawn: worldUvShape(lawn), plot: worldUvShape(plot), road: worldUvShape(road) };
  }, [radius, w, d]);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  return (
    <group rotation-x={-Math.PI / 2}>
      <mesh geometry={geos.lawn} position-z={-0.06} receiveShadow>
        <meshStandardMaterial map={grass} color={grass ? '#8d9f72' : '#5f8a4c'} roughness={1} />
      </mesh>
      <mesh geometry={geos.road} position-z={-0.04} receiveShadow>
        <meshStandardMaterial
          map={asphalt}
          color={asphalt ? '#6f7174' : '#4b5058'}
          roughness={0.95}
        />
      </mesh>
      <mesh geometry={geos.plot} position-z={-0.03} receiveShadow>
        <meshStandardMaterial map={paving} color={paving ? '#c4b9a8' : '#b5ad9f'} roughness={0.9} />
      </mesh>
    </group>
  );
}

/** Instanced trees (trunk + three foliage clusters each, varied greens) around the plot. */
function Trees({ radius, site }) {
  const [w, d] = site || [radius * 1.1, radius * 1.1];
  const trees = useMemo(() => {
    const out = [];
    const hw = w / 2 + 13;
    const hd = d / 2 + 13;
    const per = 2 * (hw + hd);
    const n = Math.max(14, Math.round(per / 7));
    for (let i = 0; i < n; i++) {
      let t = (i / n) * per;
      let x;
      let z;
      if (t < 2 * hw) [x, z] = [-hw + t, -hd];
      else if ((t -= 2 * hw) < 2 * hd) [x, z] = [hw, -hd + t];
      else if ((t -= 2 * hd) < 2 * hw) [x, z] = [hw - t, hd];
      else [x, z] = [-hw, hd - (t - 2 * hw)];
      const k = (i * 9301 + 49297) % 233280;
      const jitter = (k / 233280 - 0.5) * 2;
      out.push({
        x: x + jitter * 1.5,
        z: z + jitter * 1.2,
        s: 0.9 + ((i * 53) % 9) / 14,
        hue: (i * 37) % 5,
      });
    }
    // a few outer trees for depth
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.3;
      const r = Math.max(hw, hd) + 22 + ((i * 71) % 13);
      out.push({
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        s: 1.1 + ((i * 29) % 7) / 10,
        hue: i % 5,
      });
    }
    return out;
  }, [w, d]);
  const greens = ['#4f7f3a', '#5d8c45', '#3f6e36', '#6b9a4e', '#557a3c'].map(
    (c) => new THREE.Color(c)
  );
  const setTrunks = useInstances(trees, (p, m) =>
    m.compose(
      new THREE.Vector3(p.x, 1.4 * p.s, p.z),
      new THREE.Quaternion(),
      new THREE.Vector3(p.s, p.s, p.s)
    )
  );
  const blobs = useMemo(
    () =>
      trees.flatMap((p, i) =>
        [
          [0, 3.6, 0, 1.9],
          [0.9, 3.0, 0.4, 1.4],
          [-0.7, 3.1, -0.6, 1.5],
        ].map(([dx, dy, dz, r], j) => ({
          x: p.x + dx * p.s,
          y: dy * p.s,
          z: p.z + dz * p.s,
          r: r * p.s,
          c: greens[(p.hue + j + i) % greens.length],
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trees]
  );
  const setCrowns = useInstances(
    blobs,
    (p, m) =>
      m.compose(
        new THREE.Vector3(p.x, p.y, p.z),
        new THREE.Quaternion(),
        new THREE.Vector3(p.r, p.r * 0.9, p.r)
      ),
    (p) => p.c
  );
  return (
    <group>
      <instancedMesh ref={setTrunks} args={[null, null, trees.length]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 2.8, 7]} />
        <meshStandardMaterial color="#6a4d36" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={setCrowns} args={[null, null, blobs.length]} castShadow receiveShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
    </group>
  );
}

function useInstances(list, place, colorOf) {
  const [ref, setRef] = useState(null);
  useEffect(() => {
    if (!ref) return;
    const m = new THREE.Matrix4();
    list.forEach((p, i) => {
      place(p, m);
      ref.setMatrixAt(i, m);
      if (colorOf) ref.setColorAt(i, colorOf(p));
    });
    ref.instanceMatrix.needsUpdate = true;
    if (ref.instanceColor) ref.instanceColor.needsUpdate = true;
  }, [ref, list, place, colorOf]);
  return setRef;
}
