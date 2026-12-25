import * as T from "three";
import { carver, eye, furNoise } from "./pelt";
import { lite } from "./quality";
import { houndSkeleton } from "./sculpt";
import { bendTo, newTread, tread } from "./tread.mjs";

/**
 * A street dog of Istanbul: melted capsules under short fur, like the cat of
 * kitty.ts. It stands on y = 0 and looks along +z.
 */
const bodies = [0, 1].map(() => new T.BufferGeometry());
const pelt = carver(bodies, [
  [lite ? 0.0145 : 0.0112, "dog"],
  [0.021, "dog"],
]);
const SHELLS = lite ? 6 : 12;

// fur, second colour, dark face, dark back, patches, pale belly
const coats: [string, string, number, number, number, number][] = [
  ["#b8925f", "#241c17", 1, 0.25, 0, 0.7],
  ["#211d1b", "#171412", 0, 0, 0, 0.25],
  ["#d3c8b6", "#2c2420", 0.3, 0, 1, 0.3],
  ["#c7ae88", "#8d6f4c", 0.25, 0.4, 0, 0.8],
  ["#87552f", "#2a1c14", 0.6, 1, 0, 0.55],
];

function hair(
  coat: number,
  shell: number,
  seed: number,
  shared: Record<string, T.IUniform>,
) {
  const [fur, mark, ...rest] = coats[coat % coats.length];
  const material = new T.MeshLambertMaterial();
  const uniforms = {
    ...shared,
    shell: { value: shell },
    furColor: { value: new T.Color(fur) },
    markColor: { value: new T.Color(mark) },
    traits: { value: new T.Vector4(...rest) },
    seed: { value: seed },
  };
  material.customProgramCacheKey = () => "hound";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float shell;varying vec3 vRest;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vRest=position;
float face=smoothstep(.3,.36,position.z)*step(.56,position.y);
float leg=1.-smoothstep(.2,.36,position.y);
float tail=smoothstep(-.37,-.44,position.z)*step(.44,position.y);
float ruff=smoothstep(.1,.2,position.z)*(1.-face)*step(.4,position.y);
float len=.0125*(1.-.78*face)*(1.-.68*leg)*(1.+.9*tail)*(1.+.45*ruff);
vec3 lay=vec3(0.,-.55,-.75)*(1.-leg)+vec3(0.,-1.,0.)*leg;
transformed+=(normal*shell+(lay-normal*dot(lay,normal))*shell*shell*1.15)*len;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float shell,seed,shut;uniform vec3 furColor,markColor;uniform vec4 traits;varying vec3 vRest;
${furNoise}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec3 q=vRest;vec3 cell=floor(q*330.);
if(shell>0.){
 float tall=.3+.7*furHash(cell);
 vec3 c=fract(q*330.)-.5;
 if(shell>tall||length(c)>.8-.5*shell/tall)discard;
}
float side=abs(q.x);
float w=furNoise(q*14.+seed)*.6+furNoise(q*45.)*.4;
bool head=q.z>.3&&q.y>.55;
float ear=head?smoothstep(.062,.072,side)*step(q.z,.372):0.;
float muzzle=head?smoothstep(.385,.44,q.z+(w-.5)*.05):0.;
// Dark face and ears, dark back, or patches here and there.
float marks=max(max(muzzle,ear)*traits.x,
 smoothstep(.47,.56,q.y+(w-.5)*.12)*(head?.35:1.)*traits.y*step(-.4,q.z));
marks=max(marks,traits.z*smoothstep(.5,.56,furNoise(vec3(q.x*5.,q.y*5.,q.z*6.)+seed)));
float hairs=furNoise(q*vec3(170.,170.,60.));
vec3 tone=mix(furColor,markColor,clamp(marks,0.,1.)*.9)*(.72+.5*hairs)*(.86+.28*w);
float pale=smoothstep(.4,.34,q.y+(w-.5)*.05)*(1.-smoothstep(.05,.11,side))*step(.2,q.y);
pale=max(pale,smoothstep(.13,.05,q.y+(w-.5)*.06));
pale=max(pale,smoothstep(.17,.24,q.z)*smoothstep(.06,.03,side)*smoothstep(.56,.5,q.y)*step(.25,q.y));
tone=mix(tone,vec3(.72,.66,.57)*(.75+.4*hairs),pale*traits.w);
float bare=0.;
if(head){
 // Nose, lips and the dark rims of the eyes.
 float nose=smoothstep(.0205,.0165,length((q-vec3(0.,.6605,.5225))*vec3(.92,1.15,1.)));
 float nostril=smoothstep(.0055,.0035,length(vec2(side-.0085,q.y-.6605)))*step(.52,q.z);
 float lip=smoothstep(.0035,.001,abs(q.y-(.6345+.012*smoothstep(.47,.4,q.z))))*step(.405,q.z);
 vec2 lid=vec2(side-.0335,q.y-.693);
 float ring=smoothstep(.0165,.0135,length(lid*vec2(1.,1.1)));
 // Closed eyes are a line that hangs a little.
 float line=smoothstep(.0024,.0008,abs(lid.y+.004-lid.x*lid.x*28.))*step(abs(lid.x),.0125);
 ring=mix(ring,line,step(.8,shut))*step(.39,q.z);
 tone=mix(tone,vec3(.022,.019,.019),max(max(nose,lip*.85),ring));
 tone=mix(tone,vec3(.002),nostril);
 bare=max(max(nose,ring),lip*.7);
}
// Toes and the dark pads under them.
float paw=smoothstep(.055,.04,q.y)*(smoothstep(.205,.22,q.z)+step(q.z,-.2)*smoothstep(-.312,-.297,q.z));
float toe=min(abs(side-.0815),min(abs(side-.0675),abs(side-.0955)));
tone*=1.-.6*paw*smoothstep(.0026,.0008,toe);
if(bare>.4&&shell>.1)discard;
diffuseColor.rgb*=tone*mix(.55,1.12,shell);`,
      );
  };
  return material;
}

type Stance = {
  /** Hips: height, ahead, nose up. */
  y: number;
  z: number;
  pitch: number;
  back: number;
  neck: number;
  head: number;
  /** Hind foot: out, ahead, how flat the long foot lies. */
  out: number;
  hind: number;
  flat: number;
  /** Front paw. */
  wide: number;
  fore: number;
  tail: number;
};
const stand: Stance = {
  y: 0.49,
  z: -0.27,
  pitch: 0,
  back: 0,
  neck: 0.12,
  head: 0.02,
  out: 0.08,
  hind: -0.29,
  flat: 0.36,
  wide: 0.082,
  fore: 0.21,
  tail: -0.35,
};
const stances: Record<string, Stance> = {
  stand,
  sniff: { ...stand, pitch: 0.1, back: 0.14, neck: 1.32, head: -0.62, y: 0.48 },
  sit: {
    ...stand,
    y: 0.155,
    z: -0.15,
    pitch: -0.86,
    back: 0.1,
    neck: 0.42,
    head: 0.36,
    out: 0.13,
    hind: 0.03,
    flat: 1.42,
    tail: -0.1,
  },
  lie: {
    ...stand,
    y: 0.118,
    pitch: -0.14,
    back: 0.05,
    neck: 0.1,
    head: 0.04,
    out: 0.15,
    hind: -0.16,
    flat: 1.46,
    wide: 0.092,
    fore: 0.38,
    tail: -0.1,
  },
};
// Chin between the paws.
stances.doze = { ...stances.lie, neck: 1.5, head: -1.38 };

const K = 2.1,
  TAU = Math.sqrt(K);
const feet = {
  frontL: [0.082 / K, 0.21 / K],
  frontR: [-0.082 / K, 0.21 / K],
  hindL: [0.08 / K, -0.29 / K],
  hindR: [-0.08 / K, -0.29 / K],
};
const rest = new Map(houndSkeleton.map(([n, , p]) => [n, new T.Vector3(...p)]));
const span = (a: string, b: string) => {
  const d = rest.get(b)!.clone().sub(rest.get(a)!);
  return { l: Math.hypot(d.y, d.z), a: Math.atan2(d.z, -d.y) };
};
const upper = span("armL", "foreL"),
  lower = span("foreL", "pawL"),
  thigh = span("thighL", "shinL"),
  shin = span("shinL", "footL"),
  foot = span("footL", "toeL");
const ball = new T.SphereGeometry(0.0145, 16, 12),
  tagShape = new T.CylinderGeometry(0.011, 0.011, 0.003, 10).rotateZ(1.4),
  tagColor = new T.MeshLambertMaterial({ color: "#e8b920" });

/** `legs`: which way they point when it sleeps on its side, +1 is its left. */
export function hound(
  scene: T.Object3D,
  coat: number,
  seed: number,
  legs: number,
) {
  pelt.ask();
  const root = new T.Group();
  const bones: Record<string, T.Bone> = {};
  const list = houndSkeleton.map(([name, parent]) => {
    const b = (bones[name] = new T.Bone());
    b.position.copy(rest.get(name)!);
    if (parent) {
      b.position.sub(rest.get(parent)!);
      bones[parent].add(b);
    }
    return b;
  });
  for (const s of ["L", "R"])
    for (const n of ["arm", "thigh"]) bones[n + s].rotation.order = "ZXY";
  const { hips } = bones;
  root.add(hips);
  root.updateMatrixWorld(true);
  const bind = new T.Skeleton(list);
  const shared = { shut: { value: 0 } };
  const layers = Array.from({ length: SHELLS }, (_, i) => {
    const mesh = new T.SkinnedMesh(
      bodies[0],
      hair(coat, i / SHELLS, seed, shared),
    );
    mesh.bind(bind, new T.Matrix4());
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  });
  const eyes: T.Mesh[] = [];
  const face = new T.Group(),
    iris = eye("#5a3518", shared, true);
  for (const s of [-1, 1]) {
    const o = new T.Mesh(ball, iris);
    o.position.set(s * 0.0325, 0.0275, 0.0815);
    o.rotation.set(-0.08, s * 0.52, 0);
    eyes.push(o);
    face.add(o);
  }
  // The tag of the municipality: this one is vaccinated.
  const tag = new T.Mesh(tagShape, tagColor);
  tag.position.set(0.0985, 0.012, 0.022);
  face.add(tag);
  face.visible = false;
  bones.head.add(face);
  scene.add(root);

  const now: Stance = { ...stand },
    steps = newTread(),
    to = new T.Vector3(),
    frontAt = new T.Matrix4(),
    hindAt = new T.Matrix4(),
    e = new T.Euler(),
    q = new T.Quaternion();
  // Every dog has its own way to sleep, to look and to carry its tail.
  const sprawls = seed % 1 < 0.6,
    proud = (seed * 7) % 1 < 0.4;
  let side = 0,
    go = 0,
    shut = 0,
    clock = (seed * 97) % 60,
    first = true,
    every = 0;
  const ease = (a: number, b: number, rate: number, dt: number) =>
    first ? b : b + (a - b) * Math.exp(-rate * dt);

  return {
    root,
    get ready() {
      return pelt.ready;
    },
    detail(level: 0 | 1 | 2) {
      every = level && [0, lite ? 3 : 4, 6][level];
      for (const m of layers) m.geometry = bodies[Number(level > 0)];
    },
    animate(dt: number, does: string, speed: number, turn: number, wary = 0) {
      layers.forEach(
        (m, i) => (m.visible = pelt.ready && !(every && i % every)),
      );
      face.visible = pelt.ready && every < 6;
      for (const o of eyes) o.visible = shared.shut.value < 0.8;
      clock += dt;
      const asleep = does === "sleep";
      const goal =
        stances[
          asleep ? (sprawls ? "lie" : "doze") : does === "walk" ? "stand" : does
        ] ?? stand;
      for (const k of Object.keys(now) as (keyof Stance)[])
        now[k] = ease(now[k], goal[k], 2.6, dt);
      side = ease(side, asleep && sprawls ? 1 : 0, 2, dt);
      shut = ease(shut, asleep ? 1 : 0, 3, dt);
      go = ease(go, Math.min(1, speed / 0.35 + Math.abs(turn) / 0.8), 7, dt);
      first = false;
      const blink = Math.max(0, 1 - Math.abs((clock % 4.3) - 0.1) / 0.1);
      shared.shut.value = Math.max(shut, blink);

      const {
        beat,
        feet: paws,
        frontL,
      } = tread(steps, dt / TAU, (speed * TAU) / K, turn * TAU, feet);
      const tau = Math.PI * 2,
        calm = 1 - go,
        awake = 1 - shut;
      // Asleep it breathes slowly and deeply.
      const breath = Math.sin(clock * (asleep ? 1.5 : 2.4));
      const twist = Math.cos(tau * beat) * 0.06 * go,
        ahead = Math.cos(tau * (beat - frontL)) * 0.05 * go;
      hips.position.set(
        0,
        now.y - 0.012 * go + Math.cos(2 * tau * (beat - 0.05)) * 0.008 * go,
        now.z,
      );
      hips.rotation.set(
        now.pitch,
        -twist,
        Math.sin(tau * (beat - 0.05)) * 0.035 * go,
      );
      bones.chest.rotation.set(
        now.back,
        twist - ahead,
        -Math.sin(tau * (beat - 0.05)) * 0.05 * go,
      );
      bones.chest.scale.setScalar(1 + 0.012 * breath);
      const pitch = now.pitch + now.back;
      const glance =
        (Math.sin(clock * 0.41 + seed) * 0.38 + Math.sin(clock * 0.17) * 0.25) *
        calm *
        awake *
        (1 - wary);
      const snuffle = does === "sniff" ? Math.sin(clock * 7) * 0.05 : 0;
      bones.neck.rotation.set(
        now.neck + 0.3 * go + Math.cos(2 * tau * beat) * 0.03 * go,
        glance * 0.45 + ahead * 0.6 + (1 - awake) * 0.45 * legs,
        0,
      );
      bones.head.rotation.set(
        now.head - 0.2 * go + snuffle,
        glance * 0.55 + snuffle,
        glance * 0.12,
      );
      const wag = wary * Math.sin(clock * 9) * 0.25;
      for (let i = 1; i <= 4; i++)
        bones["tail" + i].rotation.set(
          i === 1
            ? now.tail + (proud || wary ? 0.75 * awake : 0)
            : proud
              ? 0.4 * awake
              : [0, -0.3, 0.1, 0.25][i - 1] * awake,
          Math.sin(clock * 0.8 - i * 0.5) * 0.06 * awake +
            wag +
            (now.y < 0.3 ? 0.35 * legs : 0) +
            Math.sin(tau * beat - i * 0.6) * 0.06 * go,
          0,
        );

      hips.updateMatrix();
      bones.chest.updateMatrix();
      hindAt.copy(hips.matrix);
      frontAt.multiplyMatrices(hindAt, bones.chest.matrix).invert();
      hindAt.invert();
      for (const s of ["L", "R"] as const) {
        const k = s === "L" ? 1 : -1;
        {
          const f = paws[`front${s}`],
            arm = bones["arm" + s],
            fore = bones["fore" + s],
            paw = bones["paw" + s];
          const tip = f.pitch * go,
            c = Math.cos(tip),
            n = Math.sin(tip);
          to.set(
            k * now.wide + (f.x * K - k * 0.082) * go,
            0.028 + f.lift * K * go + 0.05 * c + 0.045 * n,
            now.fore + (f.z * K - 0.21) * go + 0.05 * n - 0.045 * c,
          ).applyMatrix4(frontAt);
          const own = rest.get("arm" + s)!,
            base = rest.get("chest")!;
          arm.position.set(
            own.x - base.x,
            own.y - base.y,
            own.z -
              base.z +
              Math.max(-0.07, Math.min(0.07, f.away * K * 0.32)) * go,
          );
          to.sub(arm.position);
          arm.rotation.z = Math.atan2(to.x, -to.y);
          const [a, b] = bendTo(
            to.z,
            -Math.hypot(to.x, to.y),
            upper.l,
            lower.l,
            -1,
          );
          arm.rotation.x = upper.a - a;
          fore.rotation.x = lower.a - b - arm.rotation.x;
          paw.rotation.x = tip - pitch - arm.rotation.x - fore.rotation.x;
        }
        const f = paws[`hind${s}`],
          leg = bones["thigh" + s],
          calf = bones["shin" + s],
          heel = bones["foot" + s],
          toe = bones["toe" + s];
        const tip = f.pitch * go,
          c = Math.cos(tip),
          n = Math.sin(tip);
        const slant =
          now.flat +
          (Math.max(-0.7, Math.min(0.45, f.away * 3)) - f.lift * 6) * go;
        to.set(
          k * now.out + (f.x * K - k * 0.08) * go,
          0.036 + f.lift * K * go + 0.04 * n + foot.l * Math.cos(slant),
          now.hind +
            (f.z * K + 0.29) * go -
            0.04 * c -
            foot.l * Math.sin(slant),
        ).applyMatrix4(hindAt);
        to.sub(leg.position);
        leg.rotation.z = Math.atan2(to.x, -to.y);
        const [a, b] = bendTo(
          to.z,
          -Math.hypot(to.x, to.y),
          thigh.l,
          shin.l,
          1,
        );
        leg.rotation.x = thigh.a - a;
        calf.rotation.x = shin.a - b - leg.rotation.x;
        heel.rotation.x =
          foot.a - slant - now.pitch - leg.rotation.x - calf.rotation.x;
        toe.rotation.x =
          tip - now.pitch - leg.rotation.x - calf.rotation.x - heel.rotation.x;
      }
      if (side < 0.002) return;
      // Over onto its side: the whole weight on the ground, legs let go.
      const t = side * side * (3 - 2 * side);
      const roll = (name: string, x: number, y = 0, z = 0) => {
        const b = bones[name];
        e.set(x, y * legs, z * legs, b.rotation.order);
        b.quaternion.slerp(q.setFromEuler(e), t);
      };
      hips.position.lerp(to.set(-0.03 * legs, 0.081, -0.24), t);
      roll("hips", 0, 0, Math.PI / 2);
      roll("chest", 0.06, 0.03);
      roll("neck", 0.34, -0.16);
      roll("head", 0.12, -0.1, 0.05);
      // A dream now and then: the paws run a little.
      const dream =
        Math.max(0, Math.sin(clock * 0.21 + seed * 9) - 0.82) *
        Math.sin(clock * 17) *
        0.8;
      for (const s of ["L", "R"] as const) {
        const over = (s === "L" ? 1 : -1) === legs;
        const lag = over ? 0 : 0.22;
        roll("arm" + s, -0.42 + lag, 0, over ? -0.3 : 0.06);
        roll("fore" + s, -0.3 - lag + dream);
        roll("paw" + s, 0.75 + dream);
        roll("thigh" + s, -0.5 + lag, 0, over ? -0.3 : 0.04);
        roll("shin" + s, 0.42 - lag);
        roll("foot" + s, -0.3);
        roll("toe" + s, 0.75 + dream);
      }
      roll("tail1", -0.45, 0.24);
      for (let i = 2; i <= 4; i++) roll("tail" + i, -0.12, -0.04);
    },
    dispose() {
      scene.remove(root);
      for (const m of layers) (m.material as T.Material).dispose();
      iris.dispose();
      bind.dispose();
    },
  };
}
