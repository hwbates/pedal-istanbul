import * as T from "three";
import { lite } from "./quality";
import { skeleton, type Skin, type V } from "./sculpt";
import { bendTo, newTread, tread, type Foot } from "./tread.mjs";

/**
 * The cat one can be. Its body is a handful of soft capsules melted together
 * once, when somebody first asks for it; bones move it and thin shells of the
 * same skin carry the fur. It stands on y = 0 and looks along +z.
 */
export const coats = ["sarman", "tekir", "smokin"] as const;
export type Coat = (typeof coats)[number];

/** Skins: one to look at closely, one for the cats down the street, a foreleg. */
const bodies = [0, 1, 2].map(() => new T.BufferGeometry());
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
  worker.postMessage([lite ? 0.0072 : 0.0058, 0.0115, lite ? 0.0034 : 0.0027]);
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

function fur(coat: Coat, shell: number, paw = false) {
  const { fur, mark, white } = looks[coat];
  const material = new T.MeshLambertMaterial();
  const uniforms = {
    shell: { value: shell },
    furColor: { value: new T.Color(fur) },
    markColor: { value: new T.Color(mark) },
    whites: { value: white },
  };
  material.customProgramCacheKey = () => (paw ? "kitty paw" : "kitty");
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
const bool PAW=${paw};uniform float shell;varying vec3 vRest;varying vec3 vGrow;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vRest=position;vGrow=normal;
float face=smoothstep(.225,.268,position.z);
float leg=1.-smoothstep(.05,.17,position.y);
float ear=smoothstep(.372,.39,position.y);
float tail=smoothstep(-.2,-.26,position.z)*step(.2,position.y);
float len=PAW?.0052*(1.-.6*smoothstep(-.02,.02,position.z)):.0115*(1.-.72*face)*(1.-.62*leg)*(1.-.75*ear)*(1.+.35*tail);
vec3 lay=vec3(0.,-.35,-.75);
transformed+=(normal*shell+(lay-normal*dot(lay,normal))*shell*shell*.75)*len;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
const bool PAW=${paw};uniform float shell,whites;uniform vec3 furColor,markColor;varying vec3 vRest;varying vec3 vGrow;
float furHash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float furNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(furHash(i),furHash(i+vec3(1,0,0)),f.x),mix(furHash(i+vec3(0,1,0)),furHash(i+vec3(1,1,0)),f.x),f.y),
mix(mix(furHash(i+vec3(0,0,1)),furHash(i+vec3(1,0,1)),f.x),mix(furHash(i+vec3(0,1,1)),furHash(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec3 q=vRest;float fine=PAW?680.:430.;vec3 cell=floor(q*fine);
if(shell>0.){
 float tall=.35+.65*furHash(cell);
 vec3 c=fract(q*fine)-.5;
 if(shell>tall||length(c)>.78-.5*shell/tall)discard;
}
vec3 tone;
if(PAW){
 float w=furNoise(q*60.)*1.4;
 float band=smoothstep(.2,.6,sin(q.z*150.+w*1.6-abs(q.x)*30.))*smoothstep(-.012,-.03,q.z);
 tone=mix(furColor,markColor,band*.85)*(.8+.4*furNoise(q*vec3(260.,260.,110.)));
 float sock=smoothstep(-.03,-.008,q.z+w*.006);
 tone=mix(tone,vec3(.83,.79,.72),clamp(sock*whites,0.,1.)*min(1.,.35+whites));
 // The gaps between the toes lie in shadow.
 float gap=min(abs(q.x),abs(abs(q.x)-.0098));
 tone*=1.-.55*smoothstep(.0026,.0006,gap)*smoothstep(.026,.036,q.z);
}else{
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
tone=mix(furColor,markColor,marks*.85)*(.82+.36*furNoise(q*vec3(150.,150.,60.)));
float pale=smoothstep(.052,.034,q.y);
pale=max(pale,smoothstep(.19,.165,q.y+wob*.008)*smoothstep(.052,.03,abs(q.x))*step(-.17,q.z)*step(.1,q.y));
pale=max(pale,smoothstep(.118,.15,q.z-wob*.006)*smoothstep(.275,.245,q.y));
pale=max(pale,smoothstep(.262,.276,q.z)*smoothstep(.326,.314,q.y+abs(q.x)*.3));
tone=mix(tone,vec3(.83,.79,.72),clamp(pale*whites,0.,1.)*min(1.,.35+whites));
float inner=smoothstep(.372,.382,q.y)*smoothstep(.35,.75,vGrow.z)*smoothstep(.0085,.004,abs(abs(q.x)-.0385));
tone=mix(tone,vec3(.62,.36,.32),inner);
float front=step(.28,q.z),side=abs(q.x);
// A small triangle of a nose, the line under it and a mouth.
float nose=front*smoothstep(.0012,-.0006,max(side-(q.y-.3125)*.75-.0006,abs(q.y-.3165)-.0042));
tone=mix(tone,vec3(.5,.22,.21),nose);
float lip=abs(q.y-(.3035-.0045*sin(min(side/.017,1.)*2.6)));
float mouth=front*max(smoothstep(.0015,.0005,lip)*step(side,.017),smoothstep(.0011,.0004,side)*step(.303,q.y)*step(q.y,.3125));
tone=mix(tone,vec3(.09,.06,.05),mouth*.85);
// Dark lids around the eyes, and pale fur over them.
vec2 lid=vec2((side-.0225)*.94,(q.y-.3345)-(side-.0225)*.22);
float ring=length(lid*vec2(1.,1.12))*step(.24,q.z);
float eyed=step(.24,q.z)*step(.32,q.y);
tone=mix(tone,tone*1.25+.05,eyed*smoothstep(.021,.0165,ring)*(1.-whites*.25)*step(.0001,ring));
tone=mix(tone,vec3(.035,.028,.025),eyed*smoothstep(.0142,.0122,ring));
// Toes.
float fore=step(.0,q.z)*smoothstep(.13,.136,q.z)+step(q.z,.0)*smoothstep(-.122,-.116,q.z);
float toe=min(abs(side-.0475),min(abs(side-.0395),abs(side-.0555)));
float gap=fore*step(q.y,.03)*smoothstep(.0014,.0004,toe);
tone*=1.-.6*gap;
if((nose>.3||inner>.6||mouth>.4||gap>.5||(eyed>.5&&ring<.013))&&shell>.2)discard;
}
diffuseColor.rgb*=tone*mix(.62,1.12,shell);`,
      );
  };
  return material;
}

/** Wet eyes with a slit; the lids are painted on, so that they can close. */
function eye(coat: Coat, shared: Record<string, T.IUniform>) {
  const material = new T.MeshPhongMaterial({
    specular: "#ffffff",
    shininess: 160,
  });
  const color = { value: new T.Color(looks[coat].eye) };
  material.customProgramCacheKey = () => "kitty eye";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, { iris: color });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBall;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvBall=normalize(position);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float shut;uniform vec3 iris;varying vec3 vBall;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec2 e=vBall.xy;float r=length(e);
float ray=sin(atan(e.y,e.x)*46.)*.5+.5;
vec3 c=mix(iris*1.25,iris*.55,smoothstep(.12,.62,r))*(.86+.2*ray);
c=mix(c,vec3(.02),smoothstep(.62,.7,r));
c=mix(c,vec3(.006),smoothstep(.02,-.02,abs(e.x)-.16*(1.-pow(abs(e.y)/.56,2.))));
c+=vec3(.95)*smoothstep(.09,.05,length(e-vec2(.2,.26)));
float open=(1.-shut)*.66*(1.-pow(abs(e.x)/.86,2.));
c=mix(c,vec3(.03,.024,.02),smoothstep(open-.05,open,abs(e.y)));
diffuseColor.rgb=c;`,
      )
      .replace(
        "#include <specularmap_fragment>",
        "float specularStrength=1.-smoothstep(open-.05,open,abs(e.y));",
      );
  };
  return material;
}

export type Gait = {
  /** m/s along its nose, radians a second */
  speed: number;
  turn: number;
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
  const shared = { shut: { value: 0 } };
  const layers = Array.from({ length: SHELLS }, (_, i) => {
    const mesh = new T.SkinnedMesh(bodies[0], fur(coat, i / SHELLS));
    mesh.bind(bind, new T.Matrix4());
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  });
  const face = new T.Group();
  const iris = eye(coat, shared),
    ball = new T.SphereGeometry(0.0165, 24, 18);
  for (const s of [-1, 1]) {
    const o = new T.Mesh(ball, iris);
    o.position.set(s * 0.0215, 0.0225, 0.0635);
    o.rotation.set(-0.06, s * 0.36, s * 0.2);
    face.add(o);
  }
  const hairs: number[] = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const up = (i % 3) - 1,
        far = i < 3 ? 1 : 0.8;
      const a: V = [
        s * 0.0195,
        -0.004 + up * 0.0035,
        0.08 - (i > 2 ? 0.006 : 0),
      ];
      const b: V = [s * 0.05 * far, -0.001 + up * 0.009, 0.086];
      const c: V = [s * 0.078 * far, -0.007 + up * 0.016, 0.076];
      const d: V = [s * 0.1 * far, -0.017 + up * 0.021, 0.06];
      hairs.push(...a, ...b, ...b, ...c, ...c, ...d);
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
        opacity: 0.45,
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

  const steps = newTread(),
    sway = { x: 0, y: 0, roll: 0 },
    to = new T.Vector3(),
    chestAt = new T.Matrix4(),
    hipsAt = new T.Matrix4();
  // Lengths and resting angles of the bones, seen from the side.
  const span = (a: string, b: string) => {
    const d = rest.get(b)!.clone().sub(rest.get(a)!);
    return { l: Math.hypot(d.y, d.z), a: Math.atan2(d.z, -d.y) };
  };
  const upper = span("armL", "foreL"),
    lower = span("foreL", "pawL"),
    thigh = span("thighL", "shinL"),
    shin = span("shinL", "footL"),
    foot = span("footL", "toeL");
  for (const s of ["L", "R"])
    for (const n of ["arm", "thigh"]) bones[n + s].rotation.order = "ZXY";
  const blend = (b: T.Bone, x: number, k: number) => {
    b.rotation.x += (x - b.rotation.x) * k;
  };
  /**
   * What a cat sees of itself. Real legs would stay below the edge of the
   * picture, so these step a little further ahead.
   */
  type Foreleg = { root: T.Group; leg: T.Bone; paw: T.Bone };
  const mine: Partial<Record<"L" | "R", Foreleg>> = {},
    elbow = new T.Vector3();
  function foreleg(): Foreleg {
    const group = new T.Group(),
      leg = new T.Bone(),
      paw = new T.Bone();
    group.add(leg, paw);
    const both = new T.Skeleton([leg, paw], [new T.Matrix4(), new T.Matrix4()]);
    for (let i = 0; i < SHELLS; i++) {
      const mesh = new T.SkinnedMesh(bodies[2], fur(coat, i / SHELLS, true));
      mesh.bind(both, new T.Matrix4());
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    root.add(group);
    return { root: group, leg, paw };
  }
  function lookDown(s: "L" | "R", f: Foot, legs: number, up: number) {
    const m = (mine[s] ??= foreleg()),
      k = s === "L" ? 1 : -1;
    m.root.visible = ready;
    const tip = f.pitch * legs,
      c = Math.cos(tip),
      n = Math.sin(tip);
    // The ball of the foot, and the wrist behind and above it.
    to.set(
      k * 0.05 + (f.x - k * 0.044) * 0.7 * legs,
      0.016 + f.lift * 1.35 * legs + 0.0215 * c + 0.032 * n,
      0.335 + (f.z - 0.13) * legs - 0.03 * sit + 0.0165 * n - 0.032 * c,
    );
    if (fly > 0.001)
      to.lerp(
        elbow.set(
          k * 0.055,
          0.13 + 0.05 * up,
          0.37 + 0.04 * up + (s === "L" ? 0.02 : 0),
        ),
        fly,
      );
    m.paw.position.copy(to);
    m.leg.position.copy(to);
    m.paw.rotation.set(tip + 0.25 * up * fly, -k * 0.04, 0);
    // The leg comes from under the chin.
    elbow.set(k * 0.062, 0.185, 0.085).sub(to);
    const far = elbow.length();
    m.leg.rotation.order = "YXZ";
    m.leg.rotation.set(
      Math.asin(elbow.y / far),
      Math.atan2(-elbow.x, -elbow.z),
      0,
    );
    m.leg.scale.set(0.86, 0.86, Math.min(1.25, Math.max(0.5, far / 0.25)));
    m.paw.scale.setScalar(1.35);
  }
  let inside = false,
    nextBlink = 2;
  return {
    root,
    layers,
    /** From behind its own eyes a cat sees its paws, not its head. */
    hideHead(on: boolean) {
      inside = on;
      for (const m of Object.values(mine)) m.root.visible = on && ready;
    },
    /** How the walk rocks the eyes. */
    sway,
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
    animate(dt: number, { speed, turn, air, rise }: Gait) {
      layers.forEach(
        (m, i) => (m.visible = ready && !inside && !(every && i % every)),
      );
      face.visible = ready && !inside;
      clock += dt;
      const fast = Math.abs(speed);
      still = fast > 0.05 || air || Math.abs(turn) > 0.3 ? 0 : still + dt;
      sit = ease(sit, still > 2.5 ? 1 : 0, still ? 3.5 : 9, dt);
      fly = ease(fly, air ? 1 : 0, 14, dt);
      lean = ease(lean, turn, 6, dt);
      go = ease(
        go,
        Math.min(1, Math.max(fast / 0.25, Math.abs(turn) / 0.8)),
        11,
        dt,
      );
      const walk = tread(steps, dt, speed, turn),
        { feet, beat } = walk;
      run = walk.run;
      const legs = go * (1 - fly),
        tau = Math.PI * 2;
      const up = Math.max(-1, Math.min(1, rise / 5));
      const calm = 1 - go;
      nextBlink -= dt;
      if (nextBlink < 0) nextBlink = 2 + Math.random() * 5;
      // A sitting cat narrows its eyes now and then.
      shared.shut.value = Math.max(
        Math.max(0, 1 - Math.abs(nextBlink - 0.1) / 0.1),
        0.42 * sit * Math.max(0, Math.sin(clock * 0.37)),
      );

      // The back arches when the paws come together and stretches in the leap.
      const flex = Math.cos(tau * (beat - 0.86)) * run * legs;
      const breath = Math.sin(clock * 2.1) * 0.012 * calm;
      const stroll = legs * (1 - run),
        bob =
          Math.cos(2 * tau * (beat - 0.05)) * 0.0045 * stroll +
          Math.cos(2 * tau * (beat - 0.36)) * 0.016 * run * legs;
      const twist = Math.cos(tau * beat) * 0.09 * stroll,
        ahead = Math.cos(tau * (beat - walk.frontL)) * 0.08 * stroll;
      hips.position.set(
        Math.sin(tau * (beat - 0.05)) * 0.006 * stroll,
        0.235 - 0.012 * legs - 0.012 * run * legs + bob - 0.115 * sit,
        -0.12 + 0.045 * sit,
      );
      hips.rotation.set(
        -0.62 * sit - 0.2 * flex - 0.42 * up * fly,
        lean * 0.05 - twist,
        Math.sin(tau * (beat - 0.05)) * 0.045 * stroll,
      );
      bones.chest.rotation.set(
        0.02 * sit + 0.42 * flex + breath + 0.1 * up * fly,
        lean * 0.09 + twist - ahead,
        -Math.sin(tau * (beat - 0.05)) * 0.075 * stroll,
      );
      const pitch = hips.rotation.x + bones.chest.rotation.x;
      // On a stroll the head goes level, a little lower than when it stands.
      bones.neck.rotation.set(
        -0.62 * pitch * legs + 0.3 * sit + 0.2 * legs + 0.12 * run * legs,
        lean * 0.1 + ahead * 0.6,
        0,
      );
      bones.head.rotation.set(
        -0.38 * pitch * legs +
          0.26 * sit -
          0.2 * legs -
          0.1 * run * legs +
          0.34 * up * fly,
        lean * 0.14 +
          ahead * 0.4 +
          Math.sin(clock * 0.53) * 0.32 * calm * (1 - fly),
        Math.sin(tau * (beat - 0.05)) * 0.03 * stroll +
          Math.sin(clock * 0.31) * 0.06 * calm,
      );
      sway.x = hips.position.x;
      sway.y = bob;
      sway.roll = Math.sin(tau * (beat - 0.05)) * 0.008 * stroll;
      for (let i = 1; i <= 5; i++) {
        const wag =
          Math.sin(clock * 1.5 - i * 0.6) * (0.06 + 0.04 * i) +
          Math.sin(tau * beat - i * 0.7) * 0.05 * stroll;
        // Up like a question mark on a stroll, straight out at a gallop.
        const lift = [0.75, 0.42, 0.1, -0.3, -0.5][i - 1];
        bones["tail" + i].rotation.set(
          lift * (1 - run) * (1 - fly) * (1 - sit) +
            (0.1 + 0.16 * Math.sin(tau * beat - i * 0.5) * legs) * run +
            (i === 1 ? 0.42 : 0.05) * sit -
            0.12 * up * fly,
          wag * (1 - 0.6 * run) * (1 - sit) +
            0.62 * sit * (i > 1 ? 1 : 0.4) -
            lean * 0.08,
          0,
        );
      }

      hips.updateMatrix();
      bones.chest.updateMatrix();
      hipsAt.copy(hips.matrix);
      chestAt.multiplyMatrices(hipsAt, bones.chest.matrix).invert();
      hipsAt.invert();
      const drop = Math.max(0, -up) * fly,
        soar = Math.max(0, up) * fly;
      for (const s of ["L", "R"] as const) {
        const k = s === "L" ? 1 : -1;
        if (inside) {
          lookDown(s, feet[`front${s}`], legs, up);
          continue;
        }
        {
          const f = feet[`front${s}`],
            arm = bones["arm" + s],
            fore = bones["fore" + s],
            paw = bones["paw" + s];
          const tip = f.pitch * legs,
            c = Math.cos(tip),
            n = Math.sin(tip);
          // From the toes up to the wrist, and from there to the shoulder.
          to.set(
            k * 0.044 + (f.x - k * 0.044) * legs,
            0.018 + f.lift * legs + 0.018 * c + 0.02 * n,
            0.132 + (f.z - 0.13) * legs - 0.024 * sit + 0.018 * n - 0.02 * c,
          ).applyMatrix4(chestAt);
          const own = rest.get("arm" + s)!,
            base = rest.get("chest")!;
          // The shoulder blade glides along with the leg.
          arm.position.set(
            own.x - base.x,
            own.y - base.y,
            own.z -
              base.z +
              Math.max(-0.042, Math.min(0.042, f.away * 0.34)) * legs,
          );
          to.sub(arm.position);
          arm.rotation.z = Math.atan2(to.x, -to.y) * (1 - fly);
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
          if (fly > 0.001) {
            blend(arm, -1.15 * soar - 0.55 * drop, fly);
            blend(fore, -0.5 * soar - 0.1 * drop, fly);
            blend(paw, 0.7 * soar + 0.1 * drop, fly);
          }
        }
        const f = feet[`hind${s}`],
          leg = bones["thigh" + s],
          calf = bones["shin" + s],
          heel = bones["foot" + s],
          toe = bones["toe" + s];
        const tip = f.pitch * legs,
          c = Math.cos(tip),
          n = Math.sin(tip);
        // The long foot leans forward as the body passes over it.
        const slant =
          foot.a +
          (Math.max(-0.75, Math.min(0.5, f.away * 3.4)) - f.lift * 7) * legs;
        to.set(
          k * 0.048 + (f.x - k * 0.048) * legs,
          0.018 + f.lift * legs + 0.026 * n + foot.l * Math.cos(slant),
          -0.124 + (f.z + 0.128) * legs - 0.026 * c - foot.l * Math.sin(slant),
        ).applyMatrix4(hipsAt);
        to.sub(leg.position);
        leg.rotation.z = Math.atan2(to.x, -to.y) * (1 - fly) * (1 - sit);
        const [a, b] = bendTo(
          to.z,
          -Math.hypot(to.x, to.y),
          thigh.l,
          shin.l,
          1,
        );
        const tilt = hips.rotation.x;
        leg.rotation.x = thigh.a - a;
        calf.rotation.x = shin.a - b - leg.rotation.x;
        heel.rotation.x =
          foot.a - slant - tilt - leg.rotation.x - calf.rotation.x;
        toe.rotation.x =
          tip - tilt - leg.rotation.x - calf.rotation.x - heel.rotation.x;
        if (fly > 0.001) {
          blend(leg, 0.95 * soar - 0.5 * drop, fly);
          blend(calf, 0.25 * soar + 0.45 * drop, fly);
          blend(heel, 0.2 * soar - 0.35 * drop, fly);
          blend(toe, 0.5 * soar, fly);
        }
        if (sit > 0.001) {
          blend(leg, -0.72, sit);
          blend(calf, 0.95, sit);
          blend(heel, -0.95, sit);
          blend(toe, 1.34, sit);
        }
      }
    },
    dispose() {
      scene.remove(root);
      root.traverse((o) => {
        if (o instanceof T.SkinnedMesh) o.material.dispose();
      });
    },
  };
}
