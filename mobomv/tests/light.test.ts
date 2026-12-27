import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { lit } from "../lib/pc3d/light.ts";

// lib/pc3d/light.ts changes a few lines inside three.js. If an update of three.js moves those lines, this test says so.
test("the studio light fits this version of three.js", () => {
  const code = (m: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial, kind: "standard" | "lambert", style: "case" | "problem") => {
    const shader = { uniforms: {}, fragmentShader: THREE.ShaderLib[kind].fragmentShader };
    lit(m, style).onBeforeCompile(shader as never, {} as never);
    return shader.fragmentShader;
  };
  const metal = code(new THREE.MeshStandardMaterial(), "standard", "case"), matte = code(new THREE.MeshLambertMaterial(), "lambert", "case");
  for (const text of [metal, matte]) {
    assert.match(text, /shadow = 0\.2 \* \(texture2DCompare/, "soft shadows");
    assert.match(text, /float under = /, "red glow from below");
  }
  assert.match(metal, /vec3 look\(vec3 d, float row\)/, "reflections");
  assert.match(metal, /iblIrradiance \+= PI \* look\(/, "reflections in use");
  assert.match(code(new THREE.MeshStandardMaterial(), "standard", "problem"), /vec3\(1\.0, 0\.56, 0\.03\)/, "yellow for parts that do not fit");
});
