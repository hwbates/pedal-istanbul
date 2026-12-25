import * as T from "three";
import { lite } from "./quality";
import { skeleton, type Skin, type V } from "./sculpt";

/**
 * The cat one can be. Its body is a handful of soft capsules melted together
 * once, when somebody first asks for it; bones move it and thin shells of the
 * same skin carry the fur. It stands on y = 0 and looks along +z.
 */
export const coats = ["sarman", "tekir", "smokin"] as const;
export type Coat = (typeof coats)[number];

/** Two skins: one to look at closely and one for the cats down the street. */
const bodies = [new T.BufferGeometry(), new T.BufferGeometry()];
let ready = false,
  asked = false;
function carve() {
  if (asked) return;
  asked = true;
  const worker = new Worker(new URL("./sculpt.worker.ts", import.meta.url), {
    type: "module",
  });
  let n = 0;
  worker.onmessage = ({ data }: MessageEvent<Skin>) => {
    const geo = bodies[n++];
    geo.setAttribute("position", new T.BufferAttribute(data.position, 3));
    geo.setAttribute("normal", new T.BufferAttribute(data.normal, 3));
    geo.setAttribute("skinIndex", new T.BufferAttribute(data.joints, 4));
    geo.setAttribute("skinWeight", new T.BufferAttribute(data.weights, 4));
    geo.setIndex(new T.BufferAttribute(data.index, 1));
    if (n < bodies.length) return;
    ready = true;
    worker.terminate();
  };
  worker.onerror = (e) => console.error("Kedi hazırlanamadı", e.message);
  worker.postMessage([lite ? 0.0072 : 0.0058, 0.0115]);
}

const looks: Record<
  Coat,
  { fur: string; mark: string; white: number; eye: string }
> = {
  sarman: { fur: "#c9803f", mark: "#96501f", white: 1, eye: "#c79a2e" },
  tekir: { fur: "#8d7a64", mark: "#2f2721", white: 0.45, eye: "#93a83c" },
  smokin: { fur: "#1d1c1e", mark: "#141315", white: 1.25, eye: "#a8b63a" },
};
const SHELLS = lite ? 6 : 14;

function fur(coat: Coat, shell: number, shared: Record<string, T.IUniform>) {
  const { fur, mark, white } = looks[coat];
  const material = new T.MeshLambertMaterial();
  const uniforms = {
    ...shared,
    shell: { value: shell },
    furColor: { value: new T.Color(fur) },
    markColor: { value: new T.Color(mark) },
    whites: { value: white },
  };
  material.customProgramCacheKey = () => "kitty";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float shell;varying vec3 vRest;varying vec3 vGrow;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vRest=position;vGrow=normal;
float face=smoothstep(.235,.275,position.z);
float leg=1.-smoothstep(.05,.17,position.y);
float ear=smoothstep(.372,.39,position.y);
float tail=smoothstep(-.2,-.26,position.z)*step(.2,position.y);
float len=.0115*(1.-.72*face)*(1.-.62*leg)*(1.-.75*ear)*(1.+.35*tail);
vec3 lay=vec3(0.,-.35,-.75);
transformed+=(normal*shell+(lay-normal*dot(lay,normal))*shell*shell*.75)*len;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float shell,whites,headless;uniform vec3 furColor,markColor;varying vec3 vRest;varying vec3 vGrow;
float furHash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float furNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(furHash(i),furHash(i+vec3(1,0,0)),f.x),mix(furHash(i+vec3(0,1,0)),furHash(i+vec3(1,1,0)),f.x),f.y),
mix(mix(furHash(i+vec3(0,0,1)),furHash(i+vec3(1,0,1)),f.x),mix(furHash(i+vec3(0,1,1)),furHash(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
if(headless>.5&&vRest.z>-.03&&vRest.y>.19)discard;
vec3 q=vRest;vec3 cell=floor(q*430.);
if(shell>0.){
 float tall=.35+.65*furHash(cell);
 vec3 c=fract(q*430.)-.5;
 if(shell>tall||length(c)>.78-.5*shell/tall)discard;
}
float wob=furNoise(q*38.)*1.7+furNoise(q*90.)*.5;
float trunk=step(-.2,q.z)*step(q.z,.2);
float flank=smoothstep(.17,.215,q.y);
float bars=sin(q.z*128.+wob*2.4+abs(q.x)*14.);
float marks=trunk*flank*smoothstep(.05,.55,bars);
marks=max(marks,trunk*smoothstep(.012,.004,abs(q.x))*step(.27,q.y));
marks=max(marks,step(q.z,-.2)*step(.2,q.y)*max(smoothstep(-.1,.4,sin(q.z*105.+wob)),smoothstep(-.43,-.46,q.z)));
marks=max(marks,step(q.y,.165)*step(.05,q.y)*smoothstep(.15,.6,sin(q.y*190.+wob*2.)));
float skull=step(.2,q.z)*step(.3,q.y);
marks=max(marks,skull*smoothstep(.345,.36,q.y)*smoothstep(.1,.6,cos(q.x*330.))*smoothstep(.385,.37,q.y));
marks=max(marks,skull*step(.03,abs(q.x))*smoothstep(.1,.6,sin(q.y*300.+q.z*120.))*smoothstep(.36,.34,q.y));
vec3 tone=mix(furColor,markColor,marks*.85)*(.82+.36*furNoise(q*vec3(150.,150.,60.)));
float pale=smoothstep(.052,.034,q.y);
pale=max(pale,smoothstep(.19,.165,q.y+wob*.008)*smoothstep(.052,.03,abs(q.x))*step(-.17,q.z)*step(.1,q.y));
pale=max(pale,smoothstep(.118,.15,q.z-wob*.006)*smoothstep(.275,.245,q.y));
pale=max(pale,smoothstep(.258,.272,q.z)*smoothstep(.33,.318,q.y+abs(q.x)*.35));
tone=mix(tone,vec3(.83,.79,.72),clamp(pale*whites,0.,1.)*min(1.,.35+whites));
float inner=smoothstep(.374,.384,q.y)*smoothstep(.35,.75,vGrow.z)*smoothstep(.008,.004,abs(abs(q.x)-.0385));
tone=mix(tone,vec3(.62,.36,.32),inner);
float nose=smoothstep(.0085,.006,length((q-vec3(0.,.3165,.3035))*vec3(.8,1.2,.8)));
tone=mix(tone,vec3(.55,.24,.22),nose);
if((nose>.3||inner>.6)&&shell>.25)discard;
diffuseColor.rgb*=tone*mix(.62,1.12,shell);`,
      );
  };
  return material;
}

/** Eyes with a slit, drawn once for each colour. */
function eye(color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!;
  const g = c.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, color);
  g.addColorStop(0.72, color);
  g.addColorStop(0.9, "#2a2413");
  g.addColorStop(1, "#120f0b");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = "#070605";
  c.beginPath();
  c.ellipse(64, 64, 11, 42, 0, 0, 7);
  c.fill();
  c.fillStyle = "#fffdf5";
  c.beginPath();
  c.arc(82, 42, 8, 0, 7);
  c.fill();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map });
}

export type Gait = {
  /** m/s along its nose, radians a second, metres walked */
  speed: number;
  turn: number;
  way: number;
  air: boolean;
  rise: number;
};

export function kitty(scene: T.Object3D, coat: Coat) {
  carve();
  const root = new T.Group();
  root.rotation.order = "YXZ";
  const bones: Record<string, T.Bone> = {},
    rest = new Map<string, T.Vector3>();
  const list = skeleton.map(([name, parent, at]) => {
    const b = (bones[name] = new T.Bone());
    const p = new T.Vector3(...at);
    rest.set(name, p);
    b.position.copy(p);
    if (parent) {
      b.position.sub(rest.get(parent)!);
      bones[parent].add(b);
    }
    return b;
  });
  const { hips } = bones;
  root.add(hips);
  root.updateMatrixWorld(true);
  const bind = new T.Skeleton(list);
  const shared = { headless: { value: 0 } };
  const layers = Array.from({ length: SHELLS }, (_, i) => {
    const mesh = new T.SkinnedMesh(bodies[0], fur(coat, i / SHELLS, shared));
    mesh.bind(bind, new T.Matrix4());
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  });
  const face = new T.Group();
  const iris = eye(looks[coat].eye),
    ball = new T.SphereGeometry(0.0148, 18, 14).rotateY(-Math.PI / 2);
  for (const s of [-1, 1]) {
    const o = new T.Mesh(ball, iris);
    o.position.set(s * 0.0235, 0.022, 0.0765);
    o.rotation.y = s * 0.34;
    face.add(o);
  }
  const hairs: number[] = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const a: V = [s * 0.022, -0.008 + i * 0.0035, 0.083];
      const b: V = [s * 0.055, -0.013 + i * 0.008, 0.086];
      const c: V = [s * 0.085, -0.024 + i * 0.012, 0.074];
      hairs.push(...a, ...b, ...b, ...c);
    }
  face.add(
    new T.LineSegments(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.Float32BufferAttribute(hairs, 3),
      ),
      new T.LineBasicMaterial({
        color: "#f3eee2",
        transparent: true,
        opacity: 0.6,
      }),
    ),
  );
  face.visible = false;
  bones.head.add(face);
  scene.add(root);

  let still = 0,
    sit = 0,
    run = 0,
    fly = 0,
    go = 0,
    lean = 0,
    clock = 0,
    every = 0;
  const ease = (a: number, b: number, rate: number, dt: number) =>
    b + (a - b) * Math.exp(-rate * dt);

  /** One leg: `p` runs 0..1, on the ground for the first `duty` of it. */
  function leg(p: number, duty: number, swing: number) {
    p -= Math.floor(p);
    if (p < duty) return { angle: swing * (2 * (p / duty) - 1), lift: 0 };
    const u = (p - duty) / (1 - duty);
    return {
      angle: swing * Math.cos(u * Math.PI),
      lift: Math.sin(u * Math.PI),
    };
  }
  return {
    root,
    layers,
    /** From behind its own eyes a cat sees its paws, not its head. */
    hideHead(on: boolean) {
      shared.headless.value = Number(on);
    },
    /** 0 is for looking at closely; further away fewer hairs will do. */
    detail(level: 0 | 1 | 2) {
      every = level && [0, 2, lite ? 3 : 5][level];
      for (const m of layers) m.geometry = bodies[Number(level > 0)];
    },
    /** Already sitting there when one comes along. */
    settle() {
      still = 9;
      sit = 1;
      clock = Math.random() * 60;
    },
    animate(dt: number, { speed, turn, way, air, rise }: Gait) {
      layers.forEach((m, i) => (m.visible = ready && !(every && i % every)));
      face.visible = ready && !shared.headless.value;
      clock += dt;
      const fast = Math.abs(speed);
      still = fast > 0.05 || air || Math.abs(turn) > 0.3 ? 0 : still + dt;
      sit = ease(sit, still > 2.5 ? 1 : 0, still ? 3.5 : 9, dt);
      run = ease(run, fast > 3.6 ? 1 : 0, 6, dt);
      go = ease(go, Math.min(1, fast / 0.7), 10, dt);
      fly = ease(fly, air ? 1 : 0, 14, dt);
      lean = ease(lean, turn, 6, dt);
      const legs = go * (1 - fly);
      // A walk of four beats becomes a gallop: hind legs, then front legs.
      const stride = 0.36 + 0.95 * run + 0.05 * Math.min(fast, 3.6),
        beat = way / stride;
      const duty = 0.6 - 0.24 * run,
        swing = (0.42 + 0.34 * run) * legs;
      const flex = Math.sin(beat * 2 * Math.PI) * run * legs;
      const up = Math.max(-1, Math.min(1, rise / 5));

      const breath = Math.sin(clock * 2.1) * 0.012 * (1 - go);
      hips.position.set(
        0,
        0.235 -
          0.02 * run * legs +
          Math.abs(Math.sin(beat * 2 * Math.PI)) * 0.007 * legs -
          0.108 * sit +
          0.016 * run * Math.sin(beat * 2 * Math.PI + 1) * legs,
        -0.12 + 0.045 * sit,
      );
      hips.rotation.set(
        -0.72 * sit - 0.14 * flex - 0.42 * up * fly,
        lean * 0.05,
        0,
      );
      bones.chest.rotation.set(
        0.02 * sit + 0.3 * flex + breath + 0.1 * up * fly,
        lean * 0.09,
        0,
      );
      bones.neck.rotation.set(
        0.34 * sit + 0.22 * run * legs - 0.12 * flex + 0.1 * go,
        lean * 0.1,
        0,
      );
      bones.head.rotation.set(
        0.34 * sit - 0.18 * run * legs - 0.04 * go + 0.34 * up * fly,
        lean * 0.12 + Math.sin(clock * 0.53) * 0.32 * (1 - go) * (1 - fly),
        Math.sin(clock * 0.31) * 0.06 * (1 - go),
      );
      for (let i = 1; i <= 5; i++) {
        const wag = Math.sin(clock * 1.5 - i * 0.6) * (0.1 + 0.05 * i);
        // Up like a question mark on a stroll, straight out at a gallop.
        const lift = [0.75, 0.42, 0.1, -0.3, -0.5][i - 1];
        bones["tail" + i].rotation.set(
          lift * (1 - run) * (1 - fly) * (1 - sit) +
            0.12 * run +
            (i === 1 ? 0.42 : 0.05) * sit -
            0.12 * up * fly,
          wag * (1 - 0.6 * run) * (1 - sit) +
            0.62 * sit * (i > 1 ? 1 : 0.4) -
            lean * 0.08,
          0,
        );
      }
      for (const s of ["L", "R"] as const) {
        const side = s === "L" ? 0 : 0.5;
        const front = leg(
          beat + (1 - run) * (side + 0.25) + run * (0.5 + side * 0.24),
          duty,
          swing,
        );
        const hind = leg(
          beat + (1 - run) * side + run * side * 0.2,
          duty,
          swing,
        );
        const drop = Math.max(0, -up) * fly,
          soar = Math.max(0, up) * fly;
        bones["arm" + s].rotation.x =
          front.angle -
          0.5 * front.lift * legs +
          0.7 * sit -
          1.1 * soar -
          0.5 * drop;
        bones["fore" + s].rotation.x =
          -0.62 * front.lift * legs * (1 + run * 0.6) - 0.02 * sit - 0.5 * soar;
        bones["paw" + s].rotation.x =
          1.25 * front.lift * legs +
          0.1 * sit +
          0.7 * soar -
          front.angle * 0.35;
        bones["thigh" + s].rotation.x =
          hind.angle -
          0.32 * hind.lift * legs -
          0.62 * sit +
          0.95 * soar -
          0.5 * drop;
        bones["shin" + s].rotation.x =
          0.72 * hind.lift * legs + 0.95 * sit + 0.25 * soar + 0.45 * drop;
        bones["foot" + s].rotation.x =
          -0.75 * hind.lift * legs - 0.95 * sit + 0.2 * soar - 0.35 * drop;
        bones["toe" + s].rotation.x =
          0.6 * hind.lift * legs + 1.36 * sit + 0.5 * soar - hind.angle * 0.4;
      }
    },
    dispose() {
      scene.remove(root);
      for (const { material } of layers) (material as T.Material).dispose();
    },
  };
}
