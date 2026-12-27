import * as THREE from "three";

// The light on every finish. The studio's reflections are worked out once and kept in one tiny picture,
// so each dot on the screen only has to look them up. That keeps phones fast.

/** How rough the finishes are. Each has its own square in the picture. The first square is plain soft light. */
const ROUGH = [1, 0.62, 0.55, 0.5, 0.46, 0.4, 0.36, 0.16], SIZE = 64;

/** The picture, for each 3D view that is open. */
const pictures = new WeakMap<THREE.WebGLRenderer, { value: THREE.Texture | null }>();
const pictureOf = (gl: THREE.WebGLRenderer) => { let p = pictures.get(gl); if (!p) pictures.set(gl, (p = { value: null })); return p; };

/** Draws the picture from a room of lights. Dispose the result when the view closes. */
export function saveReflections(gl: THREE.WebGLRenderer, room: THREE.Scene) {
  const maker = new THREE.PMREMGenerator(gl), soft = maker.fromScene(room, 0.02), step = Math.log2(soft.height) - 2;
  const out = new THREE.WebGLRenderTarget(SIZE, SIZE * ROUGH.length, { type: THREE.HalfFloatType, depthBuffer: false });
  const copy = new THREE.ShaderMaterial({
    defines: { ENVMAP_TYPE_CUBE_UV: "", CUBEUV_TEXEL_WIDTH: (1 / (3 * Math.max(2 ** step, 112))).toFixed(12), CUBEUV_TEXEL_HEIGHT: (1 / soft.height).toFixed(12), CUBEUV_MAX_MIP: step.toFixed(1) },
    uniforms: { soft: { value: soft.texture }, rough: { value: ROUGH } }, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      #include <common>
      #include <cube_uv_reflection_fragment>
      uniform sampler2D soft; uniform float rough[${ROUGH.length}];
      void main() { // the other way round from look() below: from a place in the square to a direction
        vec2 at = floor(gl_FragCoord.xy); float row = floor(at.y / ${SIZE}.0);
        vec2 p = vec2(at.x, at.y - row * ${SIZE}.0) / ${SIZE - 1}.0 * 2.0 - 1.0;
        vec3 d = vec3(p.x, 1.0 - abs(p.x) - abs(p.y), p.y);
        if (d.y < 0.0) d.xz = (1.0 - abs(d.zx)) * vec2(d.x < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0);
        gl_FragColor = textureCubeUV(soft, normalize(d), rough[int(row)]);
      }`,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copy), stage = new THREE.Scene(), before = gl.getRenderTarget(); sheet.frustumCulled = false; stage.add(sheet);
  gl.setRenderTarget(out); gl.render(stage, new THREE.Camera()); gl.setRenderTarget(before);
  sheet.geometry.dispose(); copy.dispose(); soft.dispose(); maker.dispose();
  const picture = pictureOf(gl); picture.value = out.texture;
  return { dispose() { if (picture.value === out.texture) picture.value = null; out.dispose(); } };
}

const LOOK = `
uniform sampler2D roomLight; uniform float roomRow;
vec3 look(vec3 d, float row) { // folds all directions into one flat square
  d /= abs(d.x) + abs(d.y) + abs(d.z);
  vec2 p = d.y < 0.0 ? (1.0 - abs(d.zx)) * vec2(d.x < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0) : d.xz;
  return texture2D(roomLight, (vec2(0.0, row * ${SIZE}.0) + 0.5 + (p * 0.5 + 0.5) * ${SIZE - 1}.0) / vec2(${SIZE}.0, ${SIZE * ROUGH.length}.0)).rgb;
}
`;
const REFLECT = `
iblIrradiance += PI * look(inverseTransformDirection(geometryNormal, viewMatrix), 0.0);
radiance += look(inverseTransformDirection(normalize(mix(reflect(-geometryViewDir, geometryNormal), geometryNormal, material.roughness * material.roughness)), viewMatrix), roomRow);
`;
// Soft shadows from 5 well spread samples instead of 17.
const SHADOW = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \([\s\S]*?\( 1\.0 \/ 17\.0 \);/, `shadow = 0.2 * (texture2DCompare(shadowMap, shadowCoord.xy, shadowCoord.z)
  + texture2DCompare(shadowMap, shadowCoord.xy + vec2(dx0, dy2), shadowCoord.z) + texture2DCompare(shadowMap, shadowCoord.xy + vec2(dx3, dy0), shadowCoord.z)
  + texture2DCompare(shadowMap, shadowCoord.xy + vec2(dx1, dy3), shadowCoord.z) + texture2DCompare(shadowMap, shadowCoord.xy + vec2(dx2, dy1), shadowCoord.z));`);
// A faint red light from below. It only shows on undersides, like the glow in the MoboMV video.
const UNDER = `
float under = max(0.0, dot(inverseTransformDirection(normal, viewMatrix), vec3(-0.34, -0.93, -0.1)));
outgoingLight += min(diffuseColor.rgb, vec3(0.1)) * vec3(1.0, 0.03, 0.06) * 2.6 * under * under; // min: a white case must not turn pink
outgoingLight *= outgoingLight / (outgoingLight + 0.022); // deeper blacks
#include <opaque_fragment>`;
// The yellow look of a part that does not fit. The part keeps its shape and details.
const YELLOW = `#include <color_fragment>
diffuseColor.rgb = mix(vec3(1.0, 0.56, 0.03), vec3(1.0, 0.86, 0.35), clamp(dot(diffuseColor.rgb, vec3(1.3)), 0.0, 1.0)) * 0.72;`;

/** Puts a material in the studio light. "case": also the red glow from below. "problem": the yellow of a part that does not fit. */
export function lit<T extends THREE.MeshStandardMaterial | THREE.MeshLambertMaterial>(m: T, style: "plain" | "case" | "problem" = "plain") {
  const rough = m instanceof THREE.MeshStandardMaterial ? m.roughness : null;
  m.onBeforeCompile = (s, gl) => {
    s.fragmentShader = s.fragmentShader.replace("#include <shadowmap_pars_fragment>", SHADOW);
    if (rough !== null) {
      const row = ROUGH.reduce((best, r, i) => (i && Math.abs(r - rough) < Math.abs(ROUGH[best] - rough) ? i : best), 1);
      s.uniforms.roomLight = pictureOf(gl); s.uniforms.roomRow = { value: row };
      s.fragmentShader = s.fragmentShader.replace("void main() {", LOOK + "void main() {").replace("#include <lights_fragment_maps>", REFLECT);
    }
    if (style === "case") s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", UNDER);
    if (style === "problem") s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", YELLOW);
  };
  m.customProgramCacheKey = () => `mobomv-${style}`;
  return m;
}
