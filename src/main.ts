import { sound } from "./sound";
import { midnight } from "./midnight";
import { night } from "./hour";
import { prowl } from "./prowl";
import { stroll } from "./stroll";
import { bikes } from "./bikes";
import { OWN, kerb, strays } from "./parked.mjs";
import { perches } from "./perch";
import { birds } from "./birds";
import { coats, type Coat } from "./kitty";
import { together } from "./together";
import { orders } from "./orders";
import { pierEdges, platformEdges } from "./shore";
import { yards } from "./landmarks";
import { stairEdges } from "./houses";
import { stepEdges } from "./steps";
import { fountainEdges } from "./vodina";
import { bounce } from "./bounce";
import { directTone, riderLight, streetLight } from "./light";
import { grade, heightAt, advance } from "./terrain.mjs";
import { blocked } from "./math.mjs";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { bicycle } from "./bicycle";
import * as T from "three";
import { world, type City, type P } from "./world";
import { inside, near } from "./math.mjs";
import { cityData } from "./progress";
import { coarse, gauge, lite, steady } from "./quality";
import { pace } from "./pace.mjs";
import { touchControls } from "./touch";
import "./style.css";
const el = (id: string) => document.getElementById(id)!;
const city: City = await cityData("/balat.json", 4132234);
const terrain = city.terrain;
let pitch = 0;
let counted = false;
const renderer = new T.WebGLRenderer({ canvas: el("game"), antialias: true });
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(74, 1, 0.055, 260);
const cockpit = new T.Scene();
const domeLight = new T.HemisphereLight(0xecf6ff, 0xffdeba, 1.85);
cockpit.add(cam, domeLight);
const keyLight = new T.DirectionalLight(0xffefd6, 2.54);
keyLight.position.fromArray(city.daylight.direction);
cockpit.add(keyLight);

const ride = bicycle(cam, Math.max(...city.jobs.map((j) => j.stops.length)));
let dirty = true;
const tempo = pace();
function resize() {
  dirty = true;
  // innerWidth grows with overflowing content on phones; the canvas box does not.
  const { clientWidth: width, clientHeight: height } = renderer.domElement;
  if (!width || !height) return;
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      lite ? (coarse ? 1.5 : 1) : 1.35,
      Math.sqrt(2200000 / (width * height)),
    ) * tempo.scale,
  );
  renderer.setSize(width, height, false);
  cam.aspect = width / height;
  cam.updateProjectionMatrix();
}
resize();
window.onresize = resize;
scene.background = new T.Color("#89cef2");
scene.fog = new T.FogExp2("#c6d6e8", 0.0056);
scene.add(new T.HemisphereLight(0xdceaff, 0xdbcbc3, city.daylight.ambient));
const sun = new T.DirectionalLight(0xffe9c8, city.daylight.direct);
const direction = new T.Vector3().fromArray(city.daylight.direction);
const renderStreet = lite
  ? () => renderer.render(scene, cam)
  : streetLight(renderer, cam, sun, direction, city.daylight.haze);
scene.add(sun, sun.target);
if (lite) directTone(renderer);
const glow = bounce(renderer, city, sun, direction, lite);
scene.addEventListener("childadded", ({ child }) => glow.apply(child));
const illuminateBike = riderLight(cockpit, cam, sun);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -36,
  right: 36,
  top: 36,
  bottom: -36,
  near: 1,
  far: 190,
});
const resolution = Math.min(
  renderer.capabilities.maxTextureSize,
  lite ? 1536 : 2560,
);
sun.shadow.mapSize.setScalar(resolution);
const texel = 72 / resolution;
const sunRight = new T.Vector3()
  .crossVectors(new T.Vector3(0, 1, 0), direction)
  .normalize();
const sunUp = new T.Vector3().crossVectors(direction, sunRight);
const shadowAnchor = new T.Vector3();
sun.shadow.normalBias = 0.013;
sun.shadow.bias = -0.000055;
sun.shadow.radius = 1.42;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = T.PCFShadowMap;
const sky = await new HDRLoader().loadAsync("/materials/sky.hdr");
sky.mapping = T.EquirectangularReflectionMapping;
const {
  resetLife,
  animate,
  hit,
  update,
  noises,
  bump,
  lots,
  roofs,
  beasts,
  riders,
  actors,
  cars,
  shop,
  damlar,
  fisher,
  guard,
  tram,
} = await world(city, scene, sky, glow);
scene.background = sky;
scene.backgroundIntensity = 1.57;
scene.backgroundRotation.y = 1.5;
const params = new URLSearchParams(location.search);
const evening = midnight(
  renderer,
  scene,
  city,
  sky,
  glow,
  sun,
  direction,
  (p, q) => heightAt(terrain, p, q),
);
/** From day to midnight and back; the screen is dark meanwhile. */
function setHour(late: boolean) {
  evening.set(late);
  guard?.duty(late, x, z);
  document.body.classList.toggle("night", late);
  el("hour").textContent = late ? "Gündüze dön" : "Gece yarısına geç";
  domeLight.color.set(late ? 0xffd9ad : 0xecf6ff);
  domeLight.groundColor.set(late ? 0x8a6a4c : 0xffdeba);
  keyLight.color.set(late ? 0xa9c0ff : 0xffefd6);
  keyLight.intensity = late ? 0.12 : 2.54;
  domeLight.intensity = 1.85;
  settled = false;
  renderer.shadowMap.needsUpdate = dirty = true;
  if (!late) el("secret").classList.remove("on");
  else
    found(
      "gece",
      "Gece yarısı Balat",
      "Mahalle uyudu. Düdüğü duyarsan bekçi yakındadır.",
    );
}
let turning = false,
  wished = false;
/** Behind a dark screen; a wish made meanwhile is kept for afterwards. */
function turnTo(late: boolean) {
  wished = late;
  if (turning || late === !!night.value) return;
  turning = true;
  el("veil").classList.add("on");
  setTimeout(() => {
    setHour(wished);
    // The first pictures of the new hour are slow; nobody needs to see them.
    setTimeout(() => {
      el("veil").classList.remove("on");
      turning = false;
      turnTo(wished);
    }, 250);
  }, 480);
}
function changeHour() {
  if (turning) return;
  if (roles.open) roles.close();
  releaseControls();
  // In a room everybody has the same hour.
  if (!pair.turn(!night.value)) turnTo(!night.value);
}
const defaultRoad = city.roads.find((r) => r.id === city.start)!;
let road =
  city.roads.find(
    (r) => r.id === Number(params.get("road")) && r.p.length >= 3,
  ) ?? defaultRoad;
let segment = Math.min(
  road.p.length - 2,
  Math.max(0, Math.floor(Number(params.get("segment") ?? 1) || 0)),
);
const segments = city.roads.flatMap((r) =>
  r.p.slice(1).map((b, i) => ({ r, a: r.p[i], b })),
);
const fixed = [
  ...yards(city.buildings),
  ...stairEdges(city),
  ...stepEdges(city),
  ...pierEdges(city),
  ...fountainEdges(city),
];
const barriers = [...fixed, ...platformEdges(city)];
const blocks = city.buildings.map(({ p }) => ({
  p,
  x: Math.min(...p.map((a) => a[0])),
  X: Math.max(...p.map((a) => a[0])),
  z: Math.min(...p.map((a) => a[1])),
  Z: Math.max(...p.map((a) => a[1])),
}));
let x = 0,
  z = 0,
  angle = 0,
  v = 0,
  d = 0,
  turn = 0,
  large = false,
  last = 0,
  jumped = 0,
  settled = false;
const keys = new Set<string>();
const [longitude, latitude] = city.origin;
const anchor: P = [
  (Number(params.get("lon")) - longitude) *
    111320 *
    Math.cos((latitude * Math.PI) / 180),
  (latitude - Number(params.get("lat"))) * 111132,
];
function releaseControls() {
  keys.clear();
  touch.release();
  dirty = true;
}
const courier = orders(
  city.jobs,
  (a, b) => {
    [x, z] = a;
    angle = Math.atan2(b[0] - x, z - b[1]);
    startRide();
  },
  releaseControls,
);
function reset() {
  courier.cancel();

  dirty = true;

  const a = road.p[segment],
    b = road.p[segment + (params.has("reverse") && segment > 0 ? -1 : 1)];
  x = a[0];
  z = a[1];

  angle =
    Math.atan2(b[0] - x, z - b[1]) +
    (params.has("reverse") && segment === 0 ? Math.PI : 0);
  if (anchor.every(Number.isFinite) && canRide(anchor)) {
    [x, z] = anchor;
    const heading = Number(params.get("heading"));
    if (Number.isFinite(heading)) angle = (heading * Math.PI) / 180;
  }
  startRide();
}
/** On the bicycle one came with; the others stand where they stood. */
function startRide() {
  releaseControls();
  foot = undefined;
  paint = OWN;
  ride.paint(paint);
  racks.reset();
  dress();
  if (cat) wear(cat.coat);
  resetLife(x, z);
  pitch = Math.atan(grade(terrain, x, z, angle));
  v = d = turn = 0;
  el("hint").style.opacity = "1";
  if (large) toggle();
}
const audio = sound(city, noises);

// Bicycle or cat: everything else in the street stays the same.
const place = perches(city, fixed, lots, roofs, tram.room);
const [left, top, right, bottom] = city.box;
const racks = bikes(
  scene,
  (p, q) => place.ground(p, q),
  strays(city, (p) => canRide(p)),
);
/** Somebody who has got off, and the colour of the bicycle one rides. */
let foot: ReturnType<typeof stroll> | undefined,
  paint = OWN,
  mine: ReturnType<typeof racks.reach>,
  stopping = false,
  onFoot = false;
// The eye moves over rather than jumping when one gets on or off.
const glide = new T.Vector3();
let swing = 0;
const flocks = birds(city, beasts, place.ground, cars);
let airtime = 0;
let cat: { coat: Coat; life: ReturnType<typeof prowl> } | undefined,
  favourite: Coat = "sarman",
  leap = false;
const roles = el("roles") as HTMLDialogElement;
/** Buttons and hints for whoever one is at the moment. */
function dress() {
  document.body.classList.toggle("cat", !!cat);
  document.body.classList.toggle("foot", !!foot);
  el("pedal").textContent = cat || foot ? "Koş" : "Pedal";
  el("brake").textContent = cat ? "Zıpla" : "Fren";
  el("bell").setAttribute("aria-label", cat ? "Miyavla" : "Zil");
  el("hint").style.opacity = "1";
  stopping = false;
  dirty = true;
}
function walk() {
  foot = stroll(
    cam,
    {
      ground: place.ground,
      // The door of the bookshop is for cats.
      shut: (p, q) =>
        bump([p, q]) || racks.touches(p, q, 0.3) || !!shop?.inside(p, q),
      cabin: (p, q, y) => tram.room.aboard(p, q, y)?.section,
    },
    { x, z, angle },
  );
  v = turn = 0;
  dress();
}
/** Remembers the eye, so that `ease` can lead it from there. */
function keepEye(old: number) {
  glide.copy(cam.position);
  swing = old;
}
function alight() {
  const before = cam.position.clone(),
    spot = kerb(
      city,
      [x, z],
      angle,
      (p) => canRide(p) && !racks.hit([0, 0], p),
    );
  mine = { ...spot, paint };
  racks.leave(mine);
  const s = Math.sin(angle),
    c = Math.cos(angle),
    from: P = [x, z];
  // Beside it, on whichever side there is room.
  const h = place.ground(spot.x, spot.z);
  for (const [u, w] of [
    [-0.75, 0],
    [0.75, 0],
    [-0.75, -0.8],
    [0.75, -0.8],
    [0, -1.3],
    [0, 1.3],
    [-1.3, 0],
    [1.3, 0],
  ]) {
    [x, z] = [spot.x + c * u + s * w, spot.z + s * u - c * w];
    walk();
    if (Math.abs(foot!.floor(x, z, h) - h) < 0.4) break;
    [x, z] = from;
  }
  if (x === from[0] && z === from[1]) walk();
  glide.copy(before);
  swing = 0;
  eased = 1;
}
let eased = 0;
function mount() {
  const it = racks.reach(x, z);
  if (!it || !foot) return;
  keepEye(angle);
  racks.take(it);
  if (it !== mine)
    found(
      "bisiklet",
      "Başka bir bisiklet buldun",
      "Sahibi çayını bitirene kadar sende kalsın.",
    );
  mine = undefined;
  paint = it.paint;
  ride.paint(paint);
  foot = undefined;
  ({ x, z, angle } = it);
  // Its front may point either way: start in the one you look.
  if (Math.cos(swing - angle) < 0) angle += Math.PI;
  toRoad();
  pitch = Math.atan(grade(terrain, x, z, angle));
  v = turn = 0;
  swing -= angle;
  swing = Math.atan2(Math.sin(swing), Math.cos(swing));
  eased = 1;
  dress();
}
/** Off or on, as it may be. */
function hop() {
  if (cat || large) return;
  if (foot) mount();
  else if (Math.abs(v) > 1.2) stopping = true;
  else alight();
}
const paused = () => pair.dialog.open || courier.board.open || roles.open;
const call = () => {
  if (!cat) return audio.bell();
  audio.meow();
  guard?.hears(x, z);
  // The cats on the roof answer.
  if (damlar && damlar.near(x, cat.life.cat.y, z) < 7)
    for (const wait of [700, 1150, 1900])
      setTimeout(() => cat && audio.meow(), wait);
};
/** Up on the roofs of the cats. */
const aloft = () => !!cat && !!damlar?.aloft(x, z, cat.life.cat.y);
function wear(coat: Coat) {
  cat?.life.dispose();
  // People only count for a cat that is down among them.
  const ground = (p: number, q: number, y?: number) =>
    (y === undefined || y < heightAt(terrain, p, q) + 2.4) && bump([p, q])
      ? Infinity
      : place.ground(p, q, y);
  cat = {
    coat,
    life: prowl(
      scene,
      cam,
      coat,
      {
        ...place,
        step: ground,
        roof: (p, q) => Math.min(place.roof(p, q), tram.room.ceiling(p, q)),
        cabin: (p, q, y) => tram.room.aboard(p, q, y)?.section,
      },
      { x, z, angle },
    ),
  };
}
/** The nearest point where a bicycle can stand. */
function toRoad() {
  if (canRide([x, z])) return;
  let best = Infinity,
    spot: P = [x, z];
  for (const { a, b } of segments)
    for (let k = 0; k <= 4; k++) {
      const p: P = [
        a[0] + ((b[0] - a[0]) * k) / 4,
        a[1] + ((b[1] - a[1]) * k) / 4,
      ];
      const far = Math.hypot(p[0] - x, p[1] - z);
      if (far < best && canRide(p)) [best, spot] = [far, p];
    }
  [x, z] = spot;
}
function become(role: Coat | "bisiklet" | "yaya") {
  if (roles.open) roles.close();
  releaseControls();
  courier.cancel();
  eased = 0;
  v = turn = 0;
  if (role === "yaya") {
    if (foot) return;
    if (!cat) return alight();
    cat.life.dispose();
    cat = undefined;
    toRoad();
    walk();
  } else if (role === "bisiklet") {
    if (!cat && !foot) return;
    cat?.life.dispose();
    cat = foot = undefined;
    // The bicycle one left somewhere is this one.
    racks.reset();
    paint = OWN;
    ride.paint(paint);
    toRoad();
    pitch = Math.atan(grade(terrain, x, z, angle));
  } else {
    if (!cat) onFoot = !!foot;
    foot = undefined;
    wear((favourite = role));
  }
  dress();
  settled = false;
}
el("role").onclick = () => roles.showModal();
el("view").onclick = () => cat?.life.swapView();
el("rolesClose").onclick = () => roles.close();
roles.addEventListener("close", releaseControls);
for (const button of roles.querySelectorAll<HTMLElement>("[data-role]"))
  button.onclick = () =>
    become(button.dataset.role as Coat | "bisiklet" | "yaya");
el("mount").onclick = hop;
el("hour").onclick = changeHour;
{
  const view = renderer.domElement;
  let at: { id: number; x: number; y: number } | undefined;
  view.onpointerdown = (e) => {
    if (!(cat || foot) || at || e.button) return;
    at = { id: e.pointerId, x: e.clientX, y: e.clientY };
    view.setPointerCapture(e.pointerId);
  };
  view.onpointermove = (e) => {
    if (at?.id !== e.pointerId) return;
    cat?.life.drag(e.clientX - at.x, e.clientY - at.y, true);
    foot?.drag(e.clientX - at.x, e.clientY - at.y);
    dirty = true;
    at = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  view.onpointerup =
    view.onpointercancel =
    view.onlostpointercapture =
      (e) => {
        if (at?.id !== e.pointerId) return;
        at = undefined;
        cat?.life.drag(0, 0, false);
      };
}
const touch = touchControls(() => (dirty = true), call);
const map = el("map") as HTMLCanvasElement;
function toggle() {
  dirty = true;
  large = document.body.classList.toggle("large");
  map.width = map.height = large ? 1400 : 480;
  keys.clear();
  touch.release();
}
el("mapButton").onclick = el("location").onclick = toggle;
el("reset").onclick = reset;
/** The whole screen for the street; an iPhone has no such thing for a page. */
async function fill() {
  if (!document.fullscreenEnabled) return;
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else
      await document.documentElement.requestFullscreen({
        navigationUI: "hide",
      });
  } catch (error) {
    console.warn("Tam ekran açılamadı", error);
  }
}
{
  const button = el("full");
  button.hidden = !document.fullscreenEnabled;
  button.onclick = () => {
    button.blur();
    void fill();
  };
  document.onfullscreenchange = () => {
    const on = !!document.fullscreenElement;
    button.classList.toggle("on", on);
    button.ariaLabel = on ? "Tam ekrandan çık" : "Tam ekran";
    button.title = button.ariaLabel + " (T)";
  };
}
window.onkeydown = (e) => {
  if (paused() || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code === "KeyH") document.body.classList.toggle("clean");
  if (e.code === "KeyK" && !large && !cat) return courier.open();
  if (e.code === "KeyC")
    return become(cat ? (onFoot ? "yaya" : "bisiklet") : favourite);
  if (e.code === "KeyG") return changeHour();
  if (e.code === "KeyT") return void fill();
  if (e.code === "KeyF") return hop();
  if (e.code === "KeyV") return cat?.life.swapView();
  if (e.code === "KeyE") return foot ? undefined : call();
  keys.add(e.code);
  if (e.code === "KeyM" || (e.code === "Escape" && large)) toggle();
  if (e.code === "KeyR") reset();
  if (e.code === "KeyN") audio.toggle();
  if (e.code === "Space") {
    e.preventDefault();
    if (cat) leap = true;
    else if (!foot) {
      audio.bell();
      guard?.hears(x, z);
    }
  }
};
window.onkeyup = (e) => {
  dirty = true;
  keys.delete(e.code);
};
window.onblur = () => {
  keys.clear();
  touch.release();
  dirty = true;
  v = 0;
};
function canRide(p: P) {
  const [a, b] = p;
  if (
    city.terraces.some(({ p: [x, z], angle }) => {
      const u = (a - x) * Math.cos(angle) - (b - z) * Math.sin(angle),
        v = (a - x) * Math.sin(angle) + (b - z) * Math.cos(angle);
      return u > -1.14 && u < 1.7 && Math.abs(v) < 0.62;
    }) ||
    city.walls.some((w) =>
      w.p.some((q, i) => i && near(p, q, w.p[i - 1]) < 0.48),
    ) ||
    barriers.some(([u, v]) => near(p, u, v) < 0.6) ||
    blocked(city, p) ||
    city.posts.some(([x, z]) => (x - a) ** 2 + (z - b) ** 2 < 0.27 ** 2) ||
    a < left ||
    a > right ||
    b < top ||
    b > bottom ||
    city.water.some((poly) => inside(p, poly))
  )
    return false;
  if (
    blocks.some(
      (o) =>
        a > o.x - 0.4 &&
        a < o.X + 0.4 &&
        b > o.z - 0.4 &&
        b < o.Z + 0.4 &&
        (inside(p, o.p) ||
          o.p.some((q, j) => near(p, q, o.p[(j + 1) % o.p.length]) < 0.38)),
    )
  )
    return false;
  return !city.trees.some((t) => Math.hypot(a - t.p[0], b - t.p[1]) < 0.5);
}
const base = document.createElement("canvas");
base.width = base.height = 3000;
const ctx = base.getContext("2d")!;
ctx.translate(1500, 1500);
ctx.scale(2, 2);
ctx.fillStyle = "#e8dfcd";
ctx.fillRect(-750, -750, 1500, 1500);
function path(p: P[]) {
  ctx.beginPath();
  p.forEach(([a, b]) => ctx.lineTo(a, b));
}
for (const polys of [city.water, city.parks, city.buildings.map((b) => b.p)]) {
  ctx.fillStyle =
    polys === city.water
      ? "#76bac4"
      : polys === city.parks
        ? "#a5c88b"
        : "#c4b8a9";
  for (const p of polys) {
    path(p);
    ctx.fill();
  }
}
ctx.strokeStyle = "#fffdf4";
ctx.lineJoin = "round";
for (const r of city.roads) {
  path(r.p);
  ctx.lineWidth = r.width + 1;
  ctx.stroke();
}
ctx.strokeStyle = "#6d5bb0";
ctx.lineWidth = 2;
for (const line of city.tram.tracks) {
  path(line);
  ctx.stroke();
}
const c = map.getContext("2d")!;
function hud() {
  const k = map.width / 2,
    s = large ? 1 : 3;
  c.setTransform(1, 0, 0, 1, k, k);
  c.fillStyle = "#decfb5";
  c.fillRect(-k, -k, k * 2, k * 2);
  c.drawImage(
    base,
    (-750 - (large ? 0 : x)) * s,
    (-750 - (large ? 0 : z)) * s,
    1500 * s,
    1500 * s,
  );
  if (large) {
    c.font = "bold 23px system-ui";
    c.textAlign = "center";
    c.lineWidth = 6;
    c.strokeStyle = "#fffaf1";
    c.fillStyle = "#374745";
    const labels: P[] = [];
    for (const r of city.roads) {
      const a = r.p[0],
        b = r.p.at(-1)!,
        m = r.p[Math.floor(r.p.length / 2)];
      if (
        !r.name ||
        Math.hypot(a[0] - b[0], a[1] - b[1]) < 95 ||
        labels.some(
          (p) => Math.abs(m[0] - p[0]) < 215 && Math.abs(m[1] - p[1]) < 65,
        )
      )
        continue;
      labels.push(m);
      c.strokeText(r.name, ...m);
      c.fillText(r.name, ...m);
    }
    c.translate(x, z);
  }
  courier.draw(c, x, z, angle, s);
  pair.draw(c, x, z, s);
  if (foot && mine) {
    // Where one's own bicycle waits.
    c.beginPath();
    c.arc((mine.x - x) * s, (mine.z - z) * s, 13, 0, 7);
    c.fillStyle = "#16a59f";
    c.strokeStyle = "white";
    c.lineWidth = 5;
    c.fill();
    c.stroke();
  }
  c.rotate(angle);
  c.fillStyle = "#ec5627";
  c.strokeStyle = "white";
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(0, -35);
  c.lineTo(24, 23);
  c.lineTo(0, 14);
  c.lineTo(-24, 23);
  c.closePath();
  c.stroke();
  c.fill();
  let best = 22,
    name = "Balat";
  for (const { r, a, b } of segments) {
    if (!r.name) continue;
    const dist = near([x, z], a, b);
    if (dist < best || (dist === best && r.id === road.id)) {
      name = r.name;
      best = dist;
    }
  }
  const up = aloft(),
    trip = tram.news(x, z, cat?.life.cat.y ?? foot?.self.y ?? -99);
  el("street").textContent = shop?.inside(x, z)
    ? "Sahaf"
    : trip
      ? trip.next
        ? "T5 · Sıradaki " + trip.next
        : "T5 · Son durak"
      : up
        ? "Damlar"
        : name;
  const incline = Math.round(grade(terrain, x, z, angle) * 100);
  el("incline").textContent =
    (incline > 0 ? "↗ " : incline < 0 ? "↘ " : "→ ") +
    "%" +
    Math.abs(incline) +
    " · " +
    Math.round(up ? cat!.life.cat.y : heightAt(terrain, x, z)) +
    " m";
  el("speed").textContent = String(Math.round(Math.abs(v) * 3.6));
  el("distance").textContent =
    d < 1000 ? Math.floor(d) + " m" : (d / 1000).toFixed(2) + " km";
}
const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
let lastHud = -200;
document.addEventListener("visibilitychange", () => {
  last = performance.now();
  dirty = true;
});
/** The radio is heard at the door already: that is how one finds the shop. */
const hear = (far: number, indoors: boolean) =>
  indoors
    ? 0.5 * Math.max(0.35, 1 - far / 12)
    : 0.12 * Math.max(0, 1 - Math.max(0, far - 6) / 13) ** 2;
/** Hidden places: a line the first time, and never again. */
function found(id: string, title: string, line: string) {
  const known = (localStorage.getItem("sirlar") ?? "").split(",");
  if (known.includes(id)) return;
  localStorage.setItem("sirlar", [...known, id].filter(Boolean).join(","));
  const note = el("secret");
  note.querySelector("b")!.textContent = title;
  note.querySelector("span")!.textContent = line;
  note.classList.add("on");
  setTimeout(() => note.classList.remove("on"), 7000);
}
let turns = 0,
  drawn = { turn: -1, at: 0 };
const meter = gauge
  ? document.body.appendChild(document.createElement("output"))
  : null;
if (meter) meter.id = "gauge";
/** Only pictures that follow each other directly tell how fast they come. */
function measure(now: number) {
  if (drawn.turn === turns - 1 && !steady && tempo.tick(now - drawn.at))
    resize();
  drawn = { turn: turns, at: now };
  if (meter && !(turns % 30)) {
    const { width, height } = renderer.domElement;
    meter.textContent = `${Math.round(1000 / tempo.mean)} kare/sn · ${width}×${height} · %${Math.round(tempo.scale * 100)}`;
  }
}
function frame(now: number) {
  turns++;
  const held = keys.size > 0 || touch.active;
  const idle =
    !cat && !foot && !held && Math.abs(v) < 0.01 && Math.abs(turn) < 0.0001;
  audio.hush(large || paused());
  if (paused() || document.hidden) last = now;
  if (paused() || document.hidden || (!dirty && idle && now - last < 40)) {
    requestAnimationFrame(frame);
    return;
  }
  // The clock of the first picture may run behind the one that started it.
  const elapsed = Math.max(0, now - last) / 1000;
  const dt = Math.min(0.1, elapsed);
  last = now;
  if (pair.update(dt)) dirty = true;
  const moving =
    !large &&
    animate(
      dt,
      x,
      z,
      v,
      angle,
      courier.delivery,
      cat?.life.aboard,
      cat?.life.cat.y,
      foot?.self.y,
    );
  const flying = !large && flocks.tick(dt, (airtime += dt), x, z, v);
  beasts.end();
  if (!dirty && !moving && !flying && (large || (idle && !courier.count))) {
    requestAnimationFrame(frame);
    return;
  }
  const refreshHud = dirty;
  dirty = false;
  const pedal = key("KeyW", "ArrowUp") || touch.pedal,
    brake = key("KeyS", "ArrowDown") || touch.brake;
  if (!large) {
    const steer = T.MathUtils.clamp(
      key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft") + touch.steer,
      -1,
      1,
    );
    if (cat) {
      const { life } = cat,
        self = life.cat;
      const before = self.way;
      life.tick(dt, {
        steer,
        go: !!pedal || touch.push > 0.25,
        run: keys.has("ShiftLeft") || keys.has("ShiftRight") || touch.pedal > 0,
        back: !touch.brake && (!!brake || touch.push < -0.5),
        jump: leap || touch.brake > jumped,
      });
      jumped = touch.brake;
      leap = false;
      ({ x, z, angle } = self);
      v = self.speed;
      d += self.way - before;
    } else if (foot) {
      const { self } = foot,
        before = self.way;
      foot.tick(dt, {
        steer,
        go: !!pedal || touch.push > 0.25,
        run: keys.has("ShiftLeft") || keys.has("ShiftRight") || touch.pedal > 0,
        back: !!brake || touch.push < -0.5,
      });
      ({ x, z, angle } = self);
      v = self.speed;
      d += self.way - before;
      if (tram.room.aboard(x, z, self.y)) dirty = true;
    } else {
      turn = T.MathUtils.damp(turn, steer, 10, dt);
      angle += turn * dt * 1.55;
      const slope = grade(terrain, x, z, angle);
      pitch = T.MathUtils.damp(pitch, Math.atan(slope), 7, dt);
      v = advance(v, slope, stopping ? 0 : pedal, stopping ? 1 : brake, dt);
      const n = Math.ceil((Math.abs(v) * dt) / 0.15) || 1;
      for (let i = 0; i < n; i++) {
        const p: P = [
          x + (Math.sin(angle) * v * dt) / n,
          z - (Math.cos(angle) * v * dt) / n,
        ];
        if (Math.abs(v) < 0.01) break;
        if (hit([x, z], p, angle) || racks.hit([x, z], p) || !canRide(p)) {
          v = 0;
          break;
        }
        [x, z] = p;
        d += (Math.hypot(1, slope) * Math.abs(v) * dt) / n;
      }
    }
    if (stopping && Math.abs(v) < 0.6) {
      v = 0;
      alight();
    }
    const near_ = foot && racks.reach(x, z),
      button = el("mount");
    button.hidden = !!cat || (foot ? !near_ : Math.abs(v) > 3);
    button.classList.toggle("off", !foot);
    const word = foot ? "Bisiklete bin" : "İn ve yürü",
      text = button.querySelector("span")!;
    if (text.textContent !== word) text.textContent = word;
    const indoors = !!shop?.inside(x, z);
    if (indoors)
      found("sahaf", "Sahafı buldun", "Kapısını yalnız kediler bilir.");
    if (fisher) {
      const self = cat?.life.cat;
      if (fisher.tick(dt, x, z, self, place.ground, audio.tackle)) dirty = true;
      const eats = fisher.day.stage === "eat";
      if (self) self.eats = eats;
      if (eats)
        found(
          "balikci",
          "Balıkçının istavritini kaptın",
          "Beklemeyi bilene düşer. Rastgele!",
        );
    }
    if (guard?.on) {
      guard.tick(dt, x, z, (p, q, long) => {
        const far = Math.hypot(p - x, q - z),
          side =
            ((p - x) * Math.cos(angle) + (q - z) * Math.sin(angle)) /
            Math.max(far, 3);
        audio.whistle(0.5 * Math.max(0, 1 - far / 260) ** 2, side * 0.85, long);
      });
      dirty = true;
      if (guard.greets)
        found(
          "bekci",
          "Gece bekçisini buldun",
          cat
            ? "“Sen de mi nöbettesin, pisi?”"
            : "“Mahalle bana emanet. İyi geceler!”",
        );
    }
    if (cat) {
      const trip = tram.news(x, z, cat.life.cat.y);
      if (trip) dirty = true;
      if (trip?.rides && trip.next)
        found(
          "tramvay",
          "Tramvay kaçağı oldun",
          `Kedilere bilet sorulmaz. Sıradaki durak ${trip.next}.`,
        );
    }
    if (cat && damlar && damlar.near(x, cat.life.cat.y, z) < 1.6)
      found("damlar", "Dam meclisini buldun", "Bir minderi hep boş tutarlar.");
    audio.tick(dt, {
      x,
      z,
      angle,
      speed: v,
      pedal: !!pedal,
      cat: !!cat,
      foot: !!foot,
      room: Number(indoors),
      night: !!night.value,
      radio: shop ? hear(shop.radio(x, z), indoors) : 0,
    });
    if (courier.tick(x, z, elapsed, d)) dirty = true;
    if (d > 4) el("hint").style.opacity = "0";
    // One anonymous count per visit, once the player has pedalled off.
    if (!cat && !foot && !counted && pedal && d > 4) {
      counted = true;
      (window as { umami?: { track(event: string): unknown } }).umami?.track(
        "ride-start",
      );
    }
  }
  update(x, z);
  const elevation = heightAt(terrain, x, z);
  const lens = cat ? (cat.life.eyes ? 86 : 60) : foot ? 68 : 74;
  if (cam.fov !== lens) {
    cam.fov = lens;
    cam.updateProjectionMatrix();
  }
  if (!cat && !foot) {
    cam.position.set(x, elevation + 1.66 + Math.sin(d * 2) * 0.012, z);
    cam.rotation.set(pitch - 0.108, -angle, -turn * v * 0.009, "YXZ");
    ride(
      turn,
      d,
      !!brake,
      v,
      courier.count,
      courier.delivery.job?.parcel ?? "#fff",
    );
  }
  if (eased > 0.002) {
    eased = T.MathUtils.damp(eased, 0, 7, dt);
    cam.position.lerp(glide, eased);
    cam.rotation.y -= swing * eased;
    dirty = true;
  }
  if (night.value) {
    const riding = !cat && !foot;
    evening.tick(x, z, cars, [
      riding
        ? {
            x: x + Math.sin(angle) * 0.7,
            y: elevation + 0.95,
            z: z - Math.cos(angle) * 0.7,
            angle: Math.PI - angle,
          }
        : undefined,
      guard?.on ? guard.torch : undefined,
    ]);
    // Hands and handlebars pass from one lamp to the next.
    if (riding)
      domeLight.intensity = T.MathUtils.damp(
        domeLight.intensity,
        0.16 + 0.75 * Math.min(1.4, glow.level(x, z)),
        5,
        dt,
      );
  }
  if (racks.tick(x, z)) renderer.shadowMap.needsUpdate = dirty = true;
  if (
    sun.target.position.distanceTo(cam.position) > 8 ||
    !renderer.info.render.frame
  ) {
    // Snap in light space to keep small patches of light fixed as we ride.
    shadowAnchor.set(x, elevation, z);
    for (const axis of [sunRight, sunUp]) {
      const projection = axis.dot(shadowAnchor);
      shadowAnchor.addScaledVector(
        axis,
        Math.round(projection / texel) * texel - projection,
      );
    }
    sun.target.position.copy(shadowAnchor);
    sun.position.copy(shadowAnchor).addScaledVector(direction, 90);
    renderer.shadowMap.needsUpdate = true;
  }
  if (
    refreshHud ||
    (now - lastHud > 80 &&
      (held || Math.abs(v) > 0.01 || el("speed").textContent !== "0"))
  ) {
    hud();
    lastHud = now;
  }
  cam.updateMatrixWorld(true);
  // Eyes adapt within a second or two, faster than that would flicker.
  const wanted = shop?.inside(x, z)
    ? 1.6
    : aloft() || tram.room.aboard(x, z, cat?.life.cat.y ?? foot?.self.y ?? -99)
      ? night.value
        ? 1.7
        : 1.08
      : glow.exposure(x, z, angle);
  renderer.toneMappingExposure = settled
    ? T.MathUtils.damp(renderer.toneMappingExposure, wanted, 1.4, dt)
    : wanted;
  settled = true;
  if (Math.abs(renderer.toneMappingExposure - wanted) > 0.004) dirty = true;
  measure(now);
  renderer.autoClear = true;
  renderStreet(scene);
  pair.names(renderer, cam);
  if (!cat && !foot) {
    illuminateBike();
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(cockpit, cam);
  }
  requestAnimationFrame(frame);
}
if (!canRide(road.p[segment])) {
  road = defaultRoad;
  segment = 1;
}
reset();
const pair = together(
  scene,
  city,
  riders,
  actors,
  () =>
    cat
      ? [x, z, angle, v, cat.life.cat.y, coats.indexOf(cat.coat) + 1]
      : foot
        ? [x, z, angle, v, foot.self.y, 0]
        : [x, z, angle, v],
  ([u, w, yaw]) => {
    for (const offset of [-4, 4, -2, 2, 0]) {
      const point: P = [u + offset * Math.sin(yaw), w - offset * Math.cos(yaw)];
      if (!canRide(point)) continue;
      courier.cancel();
      [x, z] = point;
      angle = yaw;
      if (foot) {
        // One's own bicycle stays where it was left.
        releaseControls();
        resetLife(x, z);
        walk();
      } else startRide();
      break;
    }
  },
  () => {
    dirty = true;
  },
  turnTo,
);
pair.dialog.addEventListener("close", releaseControls);
{
  const wish = params.get("kedi");
  if (wish !== null) become(coats.find((c) => c === wish) ?? favourite);
  // Whoever comes past midnight finds the quarter asleep.
  if (
    params.has("gece") ||
    (new Date().getHours() < 5 && !params.has("gunduz"))
  )
    setHour(true);
}
frame(performance.now());
el("load").remove();
