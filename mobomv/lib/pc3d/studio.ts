import * as THREE from "three";
import { saveReflections } from "./light";

// The photo studio around the PC: soft white panels, a red glow from behind, and one lamp that casts shadows.
// 1 unit = 100 mm here.

function roomOfLights() {
  const room = new THREE.Scene();
  const panel = (colour: string, power: number, at: [number, number, number], size: [number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...at); m.lookAt(0, 0, 0); room.add(m);
  };
  room.background = new THREE.Color("#1c1c1e");
  panel("#ffffff", 2.6, [-2, 9, 5], [11, 5]);     // big soft light above, a little to the front
  panel("#ffffff", 1.1, [10, 3, 5], [4, 9]);      // tall light on the right
  panel("#ffffff", 0.7, [-5, 1, 10], [7, 6]);     // soft light on the glass side
  panel("#ff9a9a", 2.3, [-10, 2.4, -4], [7, 4]);  // red glow behind, on the left
  panel("#ffeeee", 2.4, [-5, 2.6, -9.5], [8, 4]); // pale glow behind
  panel("#ffffff", 1.5, [6, 2.6, -9], [10, 4]);
  return room;
}

/** Soft reflections for every part. Dispose the result when the view closes. */
export function makeReflections(gl: THREE.WebGLRenderer) {
  const room = roomOfLights(), saved = saveReflections(gl, room);
  room.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  return saved;
}

export function makeLamps(sharp = 2048) {
  const lamps = new THREE.Group();
  const lamp = (colour: string, power: number, at: [number, number, number]) => { const l = new THREE.DirectionalLight(colour, power); l.position.set(...at); lamps.add(l); return l; };
  lamps.add(new THREE.AmbientLight("#ffffff", 0.85));
  const key = lamp("#ffffff", 2.6, [-3.2, 7.5, 9.5]);
  key.castShadow = true; key.shadow.mapSize.set(sharp, sharp);
  Object.assign(key.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 4, far: 22 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.018; key.shadow.radius = 5; key.shadow.intensity = 0.8;
  lamp("#ffffff", 1.35, [9, 2.5, 3]);
  lamp("#ffffff", 0.45, [-6, 10, -5]); // so the back is not pitch black
  return lamps;
}
