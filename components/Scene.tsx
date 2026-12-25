"use client";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, useGLTF, useProgress } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import ChipLoader from "./ChipLoader";
import { check, get, type Sel } from "@/lib/parts";

type V3 = [number, number, number];
const P = { line: "#0099FF", glass: "#ffffff", back: "#0a2c4d", board: "#16436e", cpu: "#c9d6e6", cooler: "#2a5b8c", ram: "#7fb4e6", psu: "#123a63", gpu: "#1f4f80", fan: "#06182b" };
const FLAG = "#FFF4D6"; // a part that does not fit shows in cream, like the error cards
function Box({ size, pos, color, bad }: { size: V3; pos: V3; color: string; bad?: boolean }) {
  return (
    <mesh position={pos}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={bad ? FLAG : color} roughness={0.75} metalness={0.1} />
    </mesh>
  );
}

// "Lain Li PC Case" by TCF (sketchfab.com/BigBeans1048), CC BY-NC 4.0, textures compressed.
function CaseModel({ w, h }: { w: number; h: number }) {
  const { scene } = useGLTF("/case.glb");
  const { model, turn, scale, offset } = useMemo(() => {
    const model = scene.clone(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const turn = size.z > size.x ? Math.PI / 2 : 0;
    const scale = Math.min(w / Math.max(size.x, size.z), h / size.y);
    return { model, turn, scale, offset: center.multiplyScalar(-1) };
  }, [scene, w, h]);
  return (
    <group rotation={[0, turn, 0]} scale={scale}>
      <primitive object={model} position={offset} />
    </group>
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
      {c.id === "large" && !bad.case ? (
        <Suspense fallback={null}><CaseModel w={Dp} h={H} /></Suspense>
      ) : (
        <>
      <lineSegments geometry={edges}><lineBasicMaterial color={bad.case ? FLAG : P.line} /></lineSegments>
      <mesh geometry={caseGeo}><meshStandardMaterial color={P.glass} transparent opacity={0.06} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <Box size={[Dp, H, 0.06]} pos={[0, 0, z0]} color={P.back} />
        </>
      )}
      <Box size={[bw, bh, 0.06]} pos={[bx, by, bz]} color={P.board} bad={bad.board} />
      <Box size={[0.55, 0.55, 0.08]} pos={[cx, cy, bz + 0.07]} color={P.cpu} bad={bad.cpu} />
      <Box size={[0.75, 0.75, 0.25]} pos={[cx, cy, bz + 0.25]} color={P.cooler} bad={bad.cpu} />
      {Array.from({ length: r.k! }).map((_, i) => (
        <Box key={i} size={[0.06, 1.3, 0.32]} pos={[bx + bw / 2 - 0.75 + i * 0.14, cy, bz + 0.2]} color={P.ram} bad={bad.ram} />
      ))}
      <Box size={[1.9, 0.95, 1.1]} pos={[-Dp / 2 + 1.1, -H / 2 + 0.575, z0 + 0.7]} color={P.psu} bad={bad.psu} />
      <Box size={[gl, 1.25, th]} pos={[gx, gy, z0 + 0.2 + th / 2]} color={P.gpu} bad={bad.gpu} />
      {Array.from({ length: nf }).map((_, i) => (
        <mesh key={i} rotation={[Math.PI / 2, 0, 0]} position={[gx - gl / 2 + 0.5 + ((gl - 1) * (i + 0.5)) / nf, gy, z0 + 0.2 + th + 0.01]}>
          <cylinderGeometry args={[0.4, 0.4, 0.03, 28]} />
          <meshStandardMaterial color={bad.gpu ? FLAG : P.fan} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

export default function Scene({ sel, spin = true }: { sel: Sel; spin?: boolean }) {
  const [calm, setCalm] = useState(true);
  useEffect(() => setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  // How far the PC sits above the middle of the view. Bigger is higher.
  const [lift, setLift] = useState(1);
    useEffect(() => setLift(window.matchMedia("(max-width: 860px)").matches ? 0 : 0), []);
  const [created, setCreated] = useState(false);
  const loading = useProgress((s) => s.active);
  return (
    <div>
    <Canvas onCreated={() => setCreated(true)} camera={{ position: [4, 1.2, 13], fov: 38 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true }}>
      <ambientLight intensity={1.1} />
      <directionalLight position={[6, 7, 9]} intensity={1.6} />
      <directionalLight position={[-6, -2, 5]} intensity={0.6} />
      <group position={[0, lift, 0]}>
        <Pc sel={sel} />
      </group>
      <OrbitControls enablePan={false} minDistance={7} maxDistance={20} autoRotate={spin && !calm} autoRotateSpeed={0.7} />
    </Canvas>
      {!created || loading ? <ChipLoader /> : <img className="chip-mark" src="/chip.svg" alt="" width={36} height={36} />}
    </div>
  );
}
