import * as T from "three";
import { cables, hang } from "./cables.mjs";
import type { City } from "./world";

/**
 * Draws the cables as ribbons that turn to the eye. Far away a cable is
 * thinner than a pixel: it then keeps the width of one and fades instead of
 * breaking into dots.
 */
export function wires(scene: T.Scene, city: City, clock: { value: number }) {
  const at: number[] = [],
    way: number[] = [],
    side: number[] = [],
    index: number[] = [];
  const ends = new T.Matrix4(),
    boxes: T.Matrix4[] = [];
  for (const cable of cables(city)) {
    const { a, b, radius } = cable;
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      n = Math.max(4, Math.ceil(Math.hypot(dx, dz) / 1.6));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const slope = (hang(cable, u + 0.01) - hang(cable, u - 0.01)) / 0.02;
      if (i) {
        const v = at.length / 3;
        index.push(v - 2, v - 1, v, v, v - 1, v + 1);
      }
      for (const s of [-1, 1]) {
        at.push(a[0] + dx * u, hang(cable, u), a[2] + dz * u);
        way.push(dx, slope, dz);
        side.push(s * radius, u * (1 - u) * cable.sag);
      }
    }
    for (const p of [a, b]) boxes.push(ends.clone().makeTranslation(...p));
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("way", new T.Float32BufferAttribute(way, 3));
  g.setAttribute("side", new T.Float32BufferAttribute(side, 2));
  g.setIndex(index);
  const material = new T.MeshBasicMaterial({
    color: "#15161a",
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const height = { value: 800 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.breezeTime = clock;
    shader.uniforms.viewHeight = height;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute vec3 way;attribute vec2 side;
uniform float breezeTime,viewHeight;varying float vThin;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
transformed.xz+=vec2(.87,.46)*side.y*.5*sin(breezeTime*1.3+position.x*.11+position.z*.07);`,
      )
      .replace(
        "#include <project_vertex>",
        `vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
vec3 across=normalize(cross(mvPosition.xyz,(modelViewMatrix*vec4(way,0.)).xyz)+vec3(0.,1e-6,0.));
float real=abs(side.x),pixel=-mvPosition.z*1.3/(projectionMatrix[1][1]*viewHeight);
float wide=max(real,pixel);
vThin=real/max(wide,1e-6);
mvPosition.xyz+=across*sign(side.x)*wide;
gl_Position=projectionMatrix*mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vThin;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.a*=vThin;",
      );
  };
  const mesh = new T.Mesh(g, material);
  mesh.name = "wires";
  mesh.onBeforeRender = (renderer) => {
    height.value =
      renderer.getRenderTarget()?.height ?? renderer.domElement.height;
  };
  scene.add(mesh);
  // The clamp or the small box where a cable ends.
  const clamps = new T.InstancedMesh(
    new T.BoxGeometry(0.09, 0.13, 0.09),
    new T.MeshLambertMaterial({ color: "#6d6a64" }),
    boxes.length,
  );
  boxes.forEach((m, i) => clamps.setMatrixAt(i, m));
  scene.add(clamps);
}
