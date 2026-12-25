import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Bounce } from "./bounce";
import { night } from "./hour";
import { ARM, lanterns, postHead } from "./lanterns.mjs";
import { random } from "./math.mjs";
import type { City } from "./world";

const WARM = [1, 0.68, 0.36],
  SPARKS = 120,
  STARS = 900;
type Car = { x: number; z: number; angle: number; speed: number };
type Beam = { x: number; y: number; z: number; angle: number };

/** Moon, stars, street lamps and headlights, and the way back to the day. */
export function midnight(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  city: City,
  sky: T.DataTexture,
  glow: Bounce,
  sun: T.DirectionalLight,
  direction: T.Vector3,
  ground: (x: number, z: number) => number,
) {
  // Lamps on the walls hang there by day as well.
  const hung = lanterns(city);
  const lamp = mergeGeometries([
    new T.CylinderGeometry(0.022, 0.022, ARM, 6)
      .rotateX(Math.PI / 2)
      .translate(0, 0.16, ARM / 2),
    new T.CylinderGeometry(0.014, 0.014, 0.62, 5)
      .rotateX(-0.95)
      .translate(0, -0.03, 0.26),
    new T.BoxGeometry(0.13, 0.34, 0.03).translate(0, 0.06, 0.015),
    new T.CylinderGeometry(0.05, 0.2, 0.13, 10).translate(0, 0.09, ARM),
  ]);
  const irons = new T.InstancedMesh(
    lamp,
    new T.MeshLambertMaterial({ color: "#2b3134" }),
    Math.max(1, hung.length),
  );
  hung.forEach(({ x, y, z, angle }, i) =>
    irons.setMatrixAt(
      i,
      new T.Matrix4().makeRotationY(angle).setPosition(x, y, z),
    ),
  );
  irons.count = hung.length;
  irons.receiveShadow = true;
  scene.add(irons);

  const heads = [
    ...city.lights.map((l) => ({ ...postHead(city.terrain, l), power: 17 })),
    ...hung.map(({ x, y, z, angle }) => ({
      x: x + Math.sin(angle) * ARM,
      y: y - 0.02,
      z: z + Math.cos(angle) * ARM,
      power: 12,
    })),
  ];

  // ------------------------------------------------ everything that shines
  const count = STARS + 1 + heads.length + SPARKS;
  const at = new Float32Array(count * 3),
    tint = new Float32Array(count * 3),
    /** Size in metres, or in pixels for what is in the sky; and which. */
    kind = new Float32Array(count * 2);
  const r = random(city.seed ^ 4242);
  for (let i = 0; i < STARS; i++) {
    const y = 0.04 + 0.96 * r(),
      a = r() * 6.283,
      s = Math.sqrt(1 - y * y),
      b = 0.12 + 0.9 * r() ** 5,
      cool = r();
    at.set([Math.cos(a) * s, y, Math.sin(a) * s], i * 3);
    tint.set([b * (0.8 + 0.2 * cool), b * 0.9, b * (1.1 - 0.25 * cool)], i * 3);
    kind.set([1.5 + b * 1.6, 1], i * 2);
  }
  at.set(direction.toArray(), STARS * 3);
  tint.set([0.95, 0.94, 0.86], STARS * 3);
  kind.set([1, 2], STARS * 2);
  heads.forEach(({ x, y, z, power }, i) => {
    const k = STARS + 1 + i;
    at.set([x, y, z], k * 3);
    tint.set(WARM, k * 3);
    kind.set([power > 14 ? 2.5 : 1.9, 0], k * 2);
  });
  const geo = new T.BufferGeometry();
  const position = new T.BufferAttribute(at, 3),
    color = new T.BufferAttribute(tint, 3),
    size = new T.BufferAttribute(kind, 2);
  geo.setAttribute("position", position);
  geo.setAttribute("color", color);
  geo.setAttribute("kind", size);
  const height = { value: 800 },
    buffer = new T.Vector2();
  const lights = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexColors: true,
      uniforms: { height },
      vertexShader: `
 attribute vec2 kind;
 uniform float height;
 varying vec3 tone;
 varying float sort;
 void main(){
 tone=color;sort=kind.y;
 if(kind.y>.5){
   vec4 far=viewMatrix*vec4(position*200.,0.);
   gl_Position=projectionMatrix*vec4(far.xyz,1.);
   // Behind the skyline, which itself lies just in front of the sky.
   gl_Position.z=gl_Position.w*.9999995;
   gl_PointSize=kind.y>1.5?height*.13:kind.x*max(1.,height/900.);
   return;
 }
 vec4 eye=viewMatrix*vec4(position,1.);
 float range=length(eye.xyz);
 // A lamp must not disappear in its own housing.
 eye.xyz*=max(.2,1.-.3/range);
 gl_Position=projectionMatrix*eye;
 gl_PointSize=kind.x>0.?clamp(kind.x*height*projectionMatrix[1][1]*.5/range,3.,height*.6):0.;
 tone*=exp(-range*.011);
 }`,
      fragmentShader: `
 varying vec3 tone;
 varying float sort;
 void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float d=length(p);
 if(d>1.)discard;
 vec3 rgb;
 if(sort>1.5){
   // The disc takes a fifth of the square, the rest is its haze.
   vec2 q=p*5.;
   float seas=.72+.28*sin(q.x*3.1+sin(q.y*4.3)*1.4)*sin(q.y*2.7+1.2);
   rgb=tone*(smoothstep(1.03,.95,d*5.)*seas*1.1+.075*pow(1.-d,3.));
 }else if(sort>.5)rgb=tone*(1.-d*d);
 else rgb=tone*(pow(1.-d,3.)*.3+2.6*smoothstep(.13,.05,d));
 gl_FragColor=vec4(rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  lights.frustumCulled = false;
  lights.visible = false;
  lights.renderOrder = 5;
  scene.add(lights);

  // -------------------------------------------------------------- the sky
  // Glass, cars, water and background share one picture: it is painted over.
  const pixels = sky.image.data as Uint16Array,
    day = pixels.slice(),
    dark = new Uint16Array(day.length);
  {
    const { width, height: rows } = sky.image,
      half = T.DataUtils.toHalfFloat;
    for (let j = 0; j < rows; j++) {
      // The first row is the top.
      const up = Math.max(0, Math.sin((0.5 - (j + 0.5) / rows) * Math.PI)),
        haze = Math.exp(-up * 5);
      const row = [
        0.0045 + 0.026 * haze,
        0.0075 + 0.021 * haze,
        0.019 + 0.021 * haze,
        1,
      ].map(half);
      for (let i = 0; i < width; i++) dark.set(row, (j * width + i) * 4);
    }
  }

  const fog = scene.fog as T.FogExp2,
    noon = {
      fog: fog.color.clone(),
      sun: sun.color.clone(),
      power: sun.intensity,
    };
  const dimmed = new Map<
    T.MeshBasicMaterial,
    { color: T.Color; opacity: number }
  >();
  function dim(on: boolean) {
    for (const [mat, was] of dimmed) {
      mat.color.copy(was.color);
      mat.opacity = was.opacity;
    }
    dimmed.clear();
    if (!on) return;
    // What is drawn without light would glow in the dark.
    scene.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      for (const mat of [node.material].flat() as T.Material[]) {
        if (!(mat instanceof T.MeshBasicMaterial) || dimmed.has(mat)) continue;
        if (mat.userData.lit) continue;
        dimmed.set(mat, { color: mat.color.clone(), opacity: mat.opacity });
        if (mat.userData.night !== undefined) mat.opacity = mat.userData.night;
        else mat.color.multiplyScalar(0.06);
      }
    });
  }

  let spark = 0;
  function shine(
    x: number,
    y: number,
    z: number,
    wide: number,
    rgb: readonly number[],
  ) {
    if (spark >= SPARKS) return;
    const k = STARS + 1 + heads.length + spark++;
    position.setXYZ(k, x, y, z);
    color.setXYZ(k, rgb[0], rgb[1], rgb[2]);
    size.setXY(k, wide, 0);
  }
  return {
    hung,
    set(on: boolean) {
      night.value = Number(on);
      lights.visible = on;
      pixels.set(on ? dark : day);
      // Its reflections and the cube of the background are made anew.
      sky.dispose();
      sky.needsUpdate = true;
      fog.color.copy(on ? new T.Color("#0b0f1a") : noon.fog);
      sun.color.copy(on ? new T.Color("#a9c0ff") : noon.sun);
      sun.intensity = on ? 0.085 : noon.power;
      dim(on);
      glow.hour(on ? heads : undefined);
      for (const b of glow.beams.at) b.w = 0;
    },
    /** Headlights of the cars and whoever else carries a light. */
    tick(x: number, z: number, cars: Car[], carried: (Beam | undefined)[]) {
      if (!night.value) return;
      renderer.getDrawingBufferSize(buffer);
      height.value = buffer.y;
      spark = 0;
      const near: (Car & { away: number })[] = [];
      for (const car of cars) {
        const away = Math.hypot(car.x - x, car.z - z);
        if (away > 115) continue;
        near.push({ x: car.x, z: car.z, angle: car.angle, speed: 0, away });
        const s = Math.sin(car.angle),
          c = Math.cos(car.angle);
        for (const [along, wide, tone] of [
          [2.15, 1.5, [1, 0.94, 0.8]],
          [-2.2, 0.7, [1, 0.05, 0.03]],
        ] as const)
          for (const side of [-0.62, 0.62]) {
            const u = car.x + s * along + c * side,
              w = car.z + c * along - s * side;
            shine(u, ground(u, w) + 0.68, w, wide, tone);
          }
      }
      near.sort((a, b) => a.away - b.away);
      const { at: from, ray } = glow.beams;
      from.forEach((beam, i) => {
        const it: Beam | undefined =
          i < carried.length
            ? carried[i]
            : near[i - carried.length] && {
                ...near[i - carried.length],
                y: 0,
              };
        beam.w = it ? 1 : 0;
        if (!it) return;
        const s = Math.sin(it.angle),
          c = Math.cos(it.angle);
        if (i < carried.length) beam.set(it.x, it.y, it.z, i ? 3.2 : 5.5);
        else {
          const u = it.x + s * 2.3,
            w = it.z + c * 2.3;
          beam.set(u, ground(u, w) + 0.68, w, 14);
        }
        ray[i].set(s, -0.13, c).normalize();
        if (i === 1 && carried[1])
          shine(beam.x, beam.y, beam.z, 0.7, [0.9, 0.95, 1]);
      });
      for (let k = spark; k < SPARKS; k++)
        size.setXY(STARS + 1 + heads.length + k, 0, 0);
      position.needsUpdate = color.needsUpdate = size.needsUpdate = true;
    },
  };
}
