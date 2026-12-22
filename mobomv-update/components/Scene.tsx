"use client";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { check, get, type Sel } from "@/lib/parts";

type V3 = [number, number, number];
function Box({ size, pos, color, bad, glow }: { size: V3; pos: V3; color: string; bad?: boolean; glow?: string }) {
  return (
    <mesh position={pos}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={bad ? "#ff4d3d" : color} emissive={bad ? "#701208" : glow ?? "#000000"} roughness={0.5} metalness={0.45} />
    </mesh>
  );
}

function Pc({ sel }: { sel: Sel }) {
  const { bad } = check(sel);
  const c = get(sel, "case"), b = get(sel, "board"), r = get(sel, "ram"), g = get(sel, "gpu");
  const Dp = c.max! / 100 + 0.6, H = c.h!, T = 2.3, z0 = -T / 2;
  const caseGeo = useMemo(() => new THREE.BoxGeometry(Dp, H, T), [Dp, H]);
  const edges = useMemo(() => new THREE.EdgesGeometry(caseGeo), [caseGeo]);
  const bw = b.ff === "ITX" ? 1.7 : 2.44;
  const bh = b.ff === "ATX" ? 3.05 : b.ff === "mATX" ? 2.44 : 1.7;
  const bx = -Dp / 2 + 0.2 + bw / 2, by = H / 2 - 0.2 - bh / 2, bz = z0 + 0.12;
  const cy = by + bh / 2 - 0.95, cx = bx - 0.2;
  const th = g.sl! * 0.2, gy = -H / 2 + 1.75, gx = -Dp / 2 + 0.25 + g.len! / 200, gl = g.len! / 100;
  const nf = g.len! > 260 ? 3 : 2;
  return (
    <group>
      <lineSegments geometry={edges}><lineBasicMaterial color={bad.case ? "#ff6b5e" : "#7ff0e2"} /></lineSegments>
      <mesh geometry={caseGeo}><meshStandardMaterial color="#9fe8df" transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <Box size={[Dp, H, 0.06]} pos={[0, 0, z0]} color="#0b1a1f" />
      <Box size={[bw, bh, 0.06]} pos={[bx, by, bz]} color="#27505a" bad={bad.board} />
      <Box size={[0.55, 0.55, 0.08]} pos={[cx, cy, bz + 0.07]} color="#c8d2d6" bad={bad.cpu} />
      <Box size={[0.75, 0.75, 0.25]} pos={[cx, cy, bz + 0.25]} color="#24444d" bad={bad.cpu} glow="#0a3a36" />
      {Array.from({ length: r.k! }).map((_, i) => (
        <Box key={i} size={[0.06, 1.3, 0.32]} pos={[bx + bw / 2 - 0.75 + i * 0.14, cy, bz + 0.2]} color="#2a3d45" bad={bad.ram} glow="#0f6f66" />
      ))}
      <Box size={[1.9, 0.95, 1.1]} pos={[-Dp / 2 + 1.1, -H / 2 + 0.575, z0 + 0.7]} color="#20323a" bad={bad.psu} />
      <Box size={[gl, 1.25, th]} pos={[gx, gy, z0 + 0.2 + th / 2]} color="#15262c" bad={bad.gpu} glow="#0b2b28" />
      {Array.from({ length: nf }).map((_, i) => (
        <mesh key={i} rotation={[Math.PI / 2, 0, 0]} position={[gx - gl / 2 + 0.5 + ((gl - 1) * (i + 0.5)) / nf, gy, z0 + 0.2 + th + 0.01]}>
          <cylinderGeometry args={[0.4, 0.4, 0.03, 28]} />
          <meshStandardMaterial color="#0a1316" emissive={bad.gpu ? "#701208" : "#0b4a44"} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

export default function Scene({ sel, spin = true }: { sel: Sel; spin?: boolean }) {
  const [calm, setCalm] = useState(true);
  useEffect(() => setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  return (
    <Canvas camera={{ position: [4, 1.2, 13], fov: 38 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true }}>
      <ambientLight intensity={0.8} />
      <pointLight position={[6, 7, 9]} intensity={90} />
      <pointLight position={[-7, -2, 6]} intensity={60} color="#3fd0c0" />
      <Pc sel={sel} />
      <OrbitControls enablePan={false} minDistance={7} maxDistance={20} autoRotate={spin && !calm} autoRotateSpeed={0.7} />
    </Canvas>
  );
}
