"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import ChipLoader from "./ChipLoader";
import type { Sel } from "@/lib/parts";
import { pcJobs, type Job, type Photos } from "@/lib/pc3d/pc";
import { layout } from "@/lib/pc3d/layout";
import { makeLamps, makeReflections } from "@/lib/pc3d/studio";
import { usePhotos } from "@/lib/photos";

// The 3D PC. The parts themselves are drawn in lib/pc3d, in millimetres. Here 1 unit = 100 mm.
const VIEW = new THREE.Vector3(0.578, 0.228, 0.784).normalize(); // the same angle and lens as in the MoboMV video
const FOV = 16, AIM = -0.14;
const SHARP = [1.75, 1.25, 1]; // the most dots per screen point, less when the device is slow

function Part({ job, spin }: { job: Job; spin: boolean }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the key says everything about the part
  const piece = useMemo(() => job.make(), [job.key]);
  const gl = useThree((s) => s.gl), draw = useThree((s) => s.invalidate);
  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
    // When the view only draws on demand, draw a few more times for writing and photos that load late.
    const later = [60, 400, 1200, 3000].map((ms) => setTimeout(() => draw(), ms));
    return () => { later.forEach(clearTimeout); piece.dispose(); gl.shadowMap.needsUpdate = true; };
  }, [piece, gl, draw]);
  useFrame((_, dt) => { if (spin) piece.tick?.(Math.min(dt, 0.1)); });
  return <primitive object={piece.group} position={job.at ?? [0, 0, 0]} />;
}

function Studio() {
  const gl = useThree((s) => s.gl), lamps = useMemo(() => makeLamps(), []);
  useEffect(() => {
    const light = makeReflections(gl);
    // Nothing that casts a shadow moves, so shadows are only drawn again when a part changes.
    gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;
    return () => light.dispose();
  }, [gl]);
  return <primitive object={lamps} />;
}

/** Draws the view while the fans spin. Phones draw every second frame until a finger turns the PC, so they stay cool.
 *  It also watches the speed, and calls onSlow when the device can't keep up. */
function Drive({ half, onSlow }: { half: boolean; onSlow: () => void }) {
  const run = useRef({ from: new THREE.Vector3(), rest: false, gap: 0, gaps: [] as number[] });
  useFrame(({ gl, scene, camera }, dt) => {
    const r = run.current;
    r.gap += dt;
    r.rest = half && !r.rest && r.from.equals(camera.position);
    if (r.rest) return;
    r.from.copy(camera.position); gl.render(scene, camera);
    r.gaps.push(r.gap); r.gap = 0;
    // Look at the middle value over a few seconds, so one slow moment (like changing a part) doesn't count.
    if (r.gaps.length < 90 && (r.gaps.length < 6 || r.gaps.reduce((sum, g) => sum + g, 0) < 3)) return;
    const middle = r.gaps.sort((p, q) => p - q)[r.gaps.length >> 1]; r.gaps = [];
    if (middle > 0.042) onSlow();
  }, 1);
  return null;
}

/** Moves the camera back until the whole case fits, on wide and on narrow screens. */
function Fit({ D, H, W }: { D: number; H: number; W: number }) {
  const camera = useThree((s) => s.camera), size = useThree((s) => s.size), controls = useThree((s) => s.controls) as { update(): void } | null;
  const started = useRef(false);
  useEffect(() => {
    const wide = (D * 0.82 + W * 0.58) / 100, tall = (H + D * 0.12) / 100, view = 2 * Math.tan((FOV * Math.PI) / 360);
    const far = Math.max((tall * 1.15) / view, (wide * 1.1) / (view * (size.width / Math.max(1, size.height)))) + W / 200;
    const from = started.current ? camera.position.clone().normalize() : VIEW;
    camera.position.copy(from.clone().multiplyScalar(far)); camera.lookAt(0, AIM, 0); controls?.update();
    started.current = true;
  }, [camera, controls, size.width, size.height, D, H, W]);
  return null;
}

/** photos: leave out to use the saved product photos, or pass your own ({} = always the MoboMV look). card: false hides the graphics card. */
export default function Scene({ sel, spin = true, zoom = true, card = true, photos }: { sel: Sel; spin?: boolean; zoom?: boolean; card?: boolean; photos?: Photos }) {
  const [calm, setCalm] = useState(true), [touch, setTouch] = useState(false);
  const [created, setCreated] = useState(false);
  const [seen, setSeen] = useState(true);
  const [slow, setSlow] = useState(0); // 0 = full quality, 1 = fewer dots, 2 = the fewest dots, still fans, and only draw when something changes
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches); setTouch(window.matchMedia("(pointer: coarse)").matches); }, []);
  useEffect(() => { // rest while the 3D view is scrolled off the screen
    if (!box.current) return;
    const eye = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    eye.observe(box.current);
    return () => eye.disconnect();
  }, []);

  const saved = usePhotos(sel, !!photos), use = photos ?? saved, { gpu, board } = use;
  const jobs = useMemo(() => pcJobs(sel, { gpu, board }, card), [sel, gpu, board, card]);
  const { x1, y1, glass } = useMemo(() => layout(sel), [sel]);
  const turning = spin && !calm && slow < 2;
  // Without zoom (homepage), an up or down swipe scrolls the page, so there the PC only turns sideways.
  const tilt = touch && !zoom ? Math.acos(VIEW.y) : null;
  return (
    <div ref={box} className={zoom ? undefined : "swipe-past"}>
      <Canvas flat shadows={{ type: THREE.PCFShadowMap }} frameloop={!seen ? "never" : turning ? "always" : "demand"} onCreated={() => setCreated(true)} camera={{ position: VIEW.clone().multiplyScalar(25).toArray(), fov: FOV, near: 2, far: 140 }} dpr={[1, SHARP[slow]]} gl={{ alpha: true, antialias: true }}>
        <Studio />
        <group scale={0.01}>{jobs.map((job) => <Part key={job.key} job={job} spin={turning} />)}</group>
        {turning && <Drive half={touch} onSlow={() => setSlow((n) => n + 1)} />}
        <Fit D={x1 * 2} H={y1 * 2} W={glass * 2} />
        <OrbitControls makeDefault target={[0, AIM, 0]} enablePan={false} enableZoom={zoom} minDistance={10} maxDistance={60} minPolarAngle={tilt ?? 0.35} maxPolarAngle={tilt ?? 1.85} />
      </Canvas>
      {!created ? <ChipLoader /> : <img className="chip-mark" src="/chip.svg" alt="" width={36} height={36} />}
    </div>
  );
}
