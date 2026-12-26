"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, RoundedBox } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import ChipLoader from "./ChipLoader";
import { check, get, type Sel } from "@/lib/parts";

// Everything here is drawn in code. 1 unit = 100 mm. x runs back to front of the
// case, y is up, and z comes out of the motherboard towards the glass.
type V3 = [number, number, number];
const FLAG = "#ffd84d"; // a part that does not fit glows yellow
const GLOW = "#ff2a2a";
const DARK = "#1b1d22", METAL = "#8b919c", STEEL = "#33363d";

function Box({ size, pos, color = DARK, bad, metal = 0.4, rough = 0.5, glow, round = 0 }: {
  size: V3; pos: V3; color?: string; bad?: boolean; metal?: number; rough?: number; glow?: string; round?: number;
}) {
  const material = (
    <meshStandardMaterial color={bad ? FLAG : color} metalness={bad ? 0 : metal} roughness={rough}
      emissive={bad ? FLAG : glow ?? "#000"} emissiveIntensity={bad ? 0.35 : glow ? 0.9 : 0} toneMapped={!glow || !!bad} />
  );
  return round
    ? <RoundedBox args={size} position={pos} radius={round} smoothness={3}>{material}</RoundedBox>
    : <mesh position={pos}><boxGeometry args={size} />{material}</mesh>;
}

// A fan facing +z. Turn the group to point it elsewhere.
function Fan({ pos, turn = [0, 0, 0], r = 0.6, lit = true, bad, spin, square = true }: {
  pos: V3; turn?: V3; r?: number; lit?: boolean; bad?: boolean; spin: boolean; square?: boolean;
}) {
  const blades = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (spin && blades.current) blades.current.rotation.z -= Math.min(dt, 0.1) * 5; });
  return (
    <group position={pos} rotation={turn}>
      {square && <Box size={[r * 2, r * 2, 0.16]} pos={[0, 0, -0.06]} color="#101114" bad={bad} round={0.05} />}
      <mesh position={[0, 0, 0.04]}>
        <torusGeometry args={[r * 0.9, r * 0.055, 8, 40]} />
        <meshStandardMaterial color={bad ? FLAG : lit ? GLOW : "#3a3d44"} emissive={bad ? FLAG : lit ? GLOW : "#000"} emissiveIntensity={lit || bad ? 0.9 : 0} toneMapped={!lit || !!bad} />
      </mesh>
      <group ref={blades} position={[0, 0, 0.05]}>
        {Array.from({ length: 9 }).map((_, i) => (
          <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 9]}>
            <mesh position={[r * 0.52, 0, 0]} rotation={[0.55, 0, 0.2]}>
              <boxGeometry args={[r * 0.62, r * 0.3, 0.015]} />
              <meshStandardMaterial color="#4a4e57" roughness={0.55} />
            </mesh>
          </group>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[r * 0.24, r * 0.24, 0.07, 24]} />
          <meshStandardMaterial color="#15161a" roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

function Tube({ points, color = "#0d0e10" }: { points: V3[]; color?: string }) {
  const key = JSON.stringify(points);
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3((JSON.parse(key) as V3[]).map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, 40, 0.06, 10);
  }, [key]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry}><meshStandardMaterial color={color} roughness={0.75} /></mesh>;
}

function Case({ id, D, H, T, bad, spin, frontRad, tint = "black" }: { id: string; D: number; H: number; T: number; bad?: boolean; spin: boolean; frontRad: boolean; tint?: string }) {
  const t = 0.07, x = D / 2, y = H / 2, z = T / 2;
  const white = tint === "white";
  const color = bad ? FLAG : white ? "#e6e7ea" : id === "mini" ? "#4a4e57" : STEEL;
  const panel = white ? "#d9dadd" : "#24262c", floor = white ? "#cfd0d4" : "#1a1c20";
  const bar = (size: V3, pos: V3, key: string) => <Box key={key} size={size} pos={pos} color={color} bad={bad} metal={0.6} rough={0.4} />;
  const glass = (size: V3, pos: V3) => (
    <mesh position={pos} renderOrder={2}>
      <boxGeometry args={size} />
      <meshStandardMaterial color="#cfe0f5" transparent opacity={0.07} roughness={0.05} metalness={0.2} depthWrite={false} />
    </mesh>
  );
  const fans = Math.min(3, Math.floor((H - 0.4) / 1.25));
  const slats = Math.floor((T - 0.2) / 0.16);
  return (
    <group>
      <Box size={[D, H, 0.05]} pos={[0, 0, -z]} color={panel} metal={0.5} rough={0.6} />
      <Box size={[D, 0.06, T]} pos={[0, -y, 0]} color={floor} metal={0.5} />
      <Box size={[0.05, H, T]} pos={[-x, 0, 0]} color={panel} metal={0.5} rough={0.6} />
      {[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [
        bar([D + t, t, t], [0, a * y, b * z], `x${a}${b}`),
        bar([t, H + t, t], [a * x, 0, b * z], `y${a}${b}`),
        bar([t, t, T + t], [a * x, b * y, 0], `z${a}${b}`),
      ]))}
      {glass([D, H, 0.02], [0, 0, z])}
      {id === "mid"
        ? Array.from({ length: slats }).map((_, i) => (
            <Box key={i} size={[0.08, H - 0.1, 0.09]} pos={[x + 0.05, 0, -z + 0.18 + i * 0.16]} color="#9a6236" metal={0} rough={0.75} />
          ))
        : glass([0.02, H, T], [x, 0, 0])}
      {[[-x + 0.4, -z + 0.3], [x - 0.4, -z + 0.3], [-x + 0.4, z - 0.3], [x - 0.4, z - 0.3]].map(([a, b], i) => (
        <Box key={i} size={[0.5, 0.14, 0.3]} pos={[a, -y - 0.1, b]} color="#0e0f11" />
      ))}
      {!frontRad && Array.from({ length: fans }).map((_, i) => (
        <Fan key={i} spin={spin} pos={[x - 0.2, y - 0.85 - i * 1.25, 0]} turn={[0, -Math.PI / 2, 0]} />
      ))}
      <Fan spin={spin} pos={[-x + 0.16, y - 1.35, 0.35]} turn={[0, Math.PI / 2, 0]} r={0.55} />
    </group>
  );
}

function Board({ w, h, x, y, z, ddr5, bad, children }: { w: number; h: number; x: number; y: number; z: number; ddr5: boolean; bad?: boolean; children?: ReactNode }) {
  const top = h / 2, slots = h > 3 ? 3 : h > 2 ? 2 : 1;
  return (
    <group position={[x, y, z]}>
      <Box size={[w, h, 0.05]} pos={[0, 0, 0]} color="#14161a" bad={bad} metal={0.2} rough={0.7} />
      <Box size={[0.32, 1.35, 0.42]} pos={[-w / 2 + 0.17, top - 0.8, 0.22]} color="#3b3f48" metal={0.8} rough={0.3} round={0.04} />
      <Box size={[0.03, 1.1, 0.03]} pos={[-w / 2 + 0.3, top - 0.8, 0.44]} glow={GLOW} color={GLOW} />
      <Box size={[0.95, 0.24, 0.32]} pos={[-0.2, top - 0.16, 0.17]} color="#3b3f48" metal={0.8} rough={0.3} round={0.04} />
      {Array.from({ length: slots }).map((_, i) => (
        <Box key={i} size={[0.95, 0.07, 0.1]} pos={[-0.25, top - (h < 2 ? 1.6 : 1.85) - i * 0.5, 0.07]} color={METAL} metal={0.7} />
      ))}
      {h > 2 && <Box size={[0.75, 0.6, 0.12]} pos={[w / 2 - 0.5, -h / 2 + 0.5, 0.08]} color="#3b3f48" metal={0.8} rough={0.3} round={0.04} />}
      <Box size={[0.08, 0.5, 0.12]} pos={[w / 2 - 0.06, top - 1.1, 0.07]} color="#0c0d0f" />
      {ddr5 && <Box size={[0.3, 0.03, 0.02]} pos={[w / 2 - 0.4, -h / 2 + 0.1, 0.04]} color={GLOW} glow={GLOW} />}
      {children}
    </group>
  );
}

function Gpu({ x, y, z, len, thick, founders, bad, spin }: { x: number; y: number; z: number; len: number; thick: number; founders: boolean; bad?: boolean; spin: boolean }) {
  // Hangs from its top slot: length along x, fans facing down, edge facing the glass.
  const n = founders ? 2 : 3, r = Math.min(0.5, (len - 0.3) / n / 2 - 0.02), W = 1.3;
  return (
    <group position={[x + len / 2, y - thick / 2, z + W / 2]}>
      <Box size={[len, thick, W]} pos={[0, 0, 0]} color={founders ? "#5c6069" : "#202228"} bad={bad} metal={0.7} rough={0.35} round={0.06} />
      <Box size={[len * 0.94, 0.03, W * 0.9]} pos={[0, thick / 2 + 0.01, 0]} color="#3b3f48" metal={0.8} rough={0.3} />
      <Box size={[len * 0.55, 0.05, 0.02]} pos={[-len * 0.08, thick * 0.16, W / 2 + 0.005]} color={GLOW} glow={GLOW} />
      {Array.from({ length: 14 }).map((_, i) => (
        <Box key={i} size={[0.02, thick * 0.3, 0.02]} pos={[-len * 0.42 + i * len * 0.064, -thick * 0.22, W / 2]} color={METAL} metal={0.8} />
      ))}
      <Box size={[0.24, 0.12, 0.1]} pos={[len * 0.26, thick * 0.2, W / 2 + 0.04]} color="#0c0d0f" />
      {Array.from({ length: n }).map((_, i) => (
        <Fan key={i} spin={spin} square={false} lit={!founders} r={r} pos={[-len / 2 + 0.15 + ((len - 0.3) * (i + 0.5)) / n, -thick / 2 - 0.01, 0]} turn={[Math.PI / 2, 0, 0]} />
      ))}
    </group>
  );
}

function Pc({ sel, spin }: { sel: Sel; spin: boolean }) {
  const { bad } = check(sel);
  const c = get(sel, "case"), b = get(sel, "board"), r = get(sel, "ram"), g = get(sel, "gpu");
  const l = get(sel, "cooler"), s = get(sel, "ssd"), u = get(sel, "psu");
  const D = c.max! / 100 + 0.6, H = c.h!, T = 2.3, back = -T / 2;
  const bw = b.ff === "ITX" ? 1.7 : 2.44;
  const bh = b.ff === "ATX" ? 3.05 : b.ff === "mATX" ? 2.44 : 1.7;
  const top = H / 2 - 0.65, bx = -D / 2 + 0.2 + bw / 2, by = top - bh / 2, bz = back + 0.14;
  const cx = bx - 0.18, cy = top - 0.95;
  const ramX = bx + bw / 2 - (bw < 2 ? 0.4 : 0.72);
  const frontRad = c.id === "mid" && l.rad === 360;
  const radLen = (l.rad ?? 0) / 100 + 0.35, radFans = l.rad === 360 ? 3 : 2;
  const sfx = u.ff === "SFX", pw = sfx ? 1.0 : 1.6, ph = sfx ? 0.64 : 0.86, pd = sfx ? 1.25 : 1.5;
  const radAt: V3 = frontRad ? [D / 2 - 0.3, 0, 0.1] : [0, H / 2 - 0.2, 0.3];
  return (
    <group>
      <Case id={c.id} D={D} H={H} T={T} bad={bad.case} spin={spin} frontRad={frontRad} tint={sel.color} />
      <Board w={bw} h={bh} x={bx} y={by} z={bz} ddr5={b.ram === "DDR5"} bad={bad.board} />
      <Box size={[0.55, 0.55, 0.06]} pos={[cx, cy, bz + 0.06]} color="#c9ced6" bad={bad.cpu} metal={0.9} rough={0.25} />

      {Array.from({ length: r.k! }).map((_, i) => (
        <group key={i} position={[ramX + i * 0.18, cy, bz + 0.22]}>
          <Box size={[0.07, 1.33, 0.36]} pos={[0, 0, 0]} color={r.id === "64" ? "#6c717b" : "#23252b"} bad={bad.ram} metal={0.7} rough={0.35} />
          {r.id !== "32d4" && <Box size={[0.075, 1.3, 0.06]} pos={[0, 0, 0.2]} color={GLOW} glow={GLOW} bad={bad.ram} />}
        </group>
      ))}

      {s.id !== "none" && (
        <group position={[bx - 0.2, top - (bh < 2 ? 1.5 : 1.62), bz + 0.05]}>
          <Box size={[0.8, 0.22, 0.03]} pos={[0, 0, 0]} color="#0f3d2a" metal={0.1} />
          <Box size={[0.24, 0.17, 0.03]} pos={[-0.18, 0, 0.025]} color="#0c0d0f" />
          <Box size={[0.24, 0.17, 0.03]} pos={[0.14, 0, 0.025]} color="#0c0d0f" />
        </group>
      )}

      {l.tall && (
        <group position={[cx, cy, bz + 0.1]}>
          <Box size={[0.5, 0.5, 0.12]} pos={[0, 0, 0.06]} color={METAL} metal={0.9} bad={bad.cooler} />
          {[-0.18, -0.06, 0.06, 0.18].map((o) => <Box key={o} size={[0.9, 0.05, 0.05]} pos={[0, o, 0.25]} color="#c47a4a" metal={0.9} rough={0.25} />)}
          {[-0.33, 0.2].flatMap((tower) => Array.from({ length: 11 }).map((_, i) => (
            <Box key={`${tower}${i}`} size={[0.36, 1.22, 0.035]} pos={[tower, 0, 0.4 + (i * (l.tall! / 100 - 0.55)) / 10]} color="#a9afba" bad={bad.cooler} metal={0.85} rough={0.3} />
          )))}
          <Fan spin={spin} lit={false} bad={bad.cooler} r={0.6} pos={[0.5, 0, l.tall / 200 + 0.1]} turn={[0, Math.PI / 2, 0]} />
        </group>
      )}

      {l.rad && (
        <>
          <group position={[cx, cy, bz + 0.1]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.22]}>
              <cylinderGeometry args={[0.38, 0.42, 0.42, 40]} />
              <meshStandardMaterial color={bad.cooler ? FLAG : "#15161a"} metalness={0.5} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, 0.44]}>
              <torusGeometry args={[0.3, 0.025, 10, 48]} />
              <meshStandardMaterial color={GLOW} emissive={GLOW} emissiveIntensity={0.9} toneMapped={false} />
            </mesh>
          </group>
          <group position={radAt} rotation={frontRad ? [0, 0, -Math.PI / 2] : [0, 0, 0]}>
            <Box size={[radLen, 0.27, 1.2]} pos={[0, 0, 0]} color="#17181c" bad={bad.cooler} metal={0.6} />
            {Array.from({ length: radFans }).map((_, i) => (
              <Fan key={i} spin={spin} bad={bad.cooler} r={0.59} pos={[(i - (radFans - 1) / 2) * 1.2, -0.24, 0]} turn={[Math.PI / 2, 0, 0]} />
            ))}
          </group>
          {[0, 0.16].map((o) => (
            <Tube key={o} points={frontRad
              ? [[cx + 0.3, cy + o, bz + 0.4], [cx + 1, cy + 0.5 + o, 0.3], [D / 2 - 1, H / 2 - 0.9 + o, 0.45], [D / 2 - 0.35, H / 2 - 0.45, 0.2 + o]]
              : [[cx + 0.3, cy + 0.1 - o, bz + 0.4], [cx + 0.95, cy + o, 0.5 + o], [radLen / 2 - 0.35, H / 2 - 1.1, 0.85], [radLen / 2 - 0.1, H / 2 - 0.25, 0.65 - o * 2]]} />
          ))}
        </>
      )}

      <group position={[-D / 2 + 0.1 + pw / 2, -H / 2 + 0.08 + ph / 2, back + 0.15 + pd / 2]}>
        <Box size={[pw, ph, pd]} pos={[0, 0, 0]} color="#202228" bad={bad.psu} metal={0.5} round={0.04} />
        <Box size={[pw * 0.7, ph * 0.3, 0.02]} pos={[0, 0, pd / 2]} color="#a30000" metal={0.2} />
      </group>

      <Gpu x={-D / 2 + 0.08} y={top - 1.78} z={bz + 0.1} len={g.len! / 100} thick={g.sl! * 0.2} founders={g.id !== "5090a"} bad={bad.gpu} spin={spin} />
    </group>
  );
}

export default function Scene({ sel, spin = true }: { sel: Sel; spin?: boolean }) {
  const [calm, setCalm] = useState(true);
  const [created, setCreated] = useState(false);
  useEffect(() => setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  const moving = spin && !calm;
  return (
    <div>
      <Canvas onCreated={() => setCreated(true)} camera={{ position: [5, 0.6, 10.5], fov: 36 }} dpr={[1, 1.75]} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={1.5} />
        <directionalLight position={[5, 7, 9]} intensity={3.4} />
        <directionalLight position={[-6, 2, 6]} intensity={1} color="#ffd9d0" />
        <pointLight position={[0.6, 0.6, 1]} intensity={5} color="#ff5a4a" distance={5} />
        <Environment resolution={128} frames={1}>
          <Lightformer intensity={3} position={[0, 5, 4]} scale={[9, 3, 1]} />
          <Lightformer intensity={1.6} position={[6, 1, 4]} rotation-y={-Math.PI / 3} scale={[3, 7, 1]} />
          <Lightformer intensity={1.2} color="#ff4433" position={[-6, 0, 3]} rotation-y={Math.PI / 3} scale={[3, 6, 1]} />
        </Environment>
        <Pc sel={sel} spin={moving} />
        <OrbitControls enablePan={false} minDistance={6} maxDistance={18} minAzimuthAngle={-0.9} maxAzimuthAngle={1.35} minPolarAngle={0.5} maxPolarAngle={2.2} />
      </Canvas>
      {!created ? <ChipLoader /> : <img className="chip-mark" src="/chip.svg" alt="" width={36} height={36} />}
    </div>
  );
}
