import * as T from "three";
import { kitty, type Coat } from "./kitty";
import type { perches } from "./perch";
import { newCat, stalk } from "./stalk.mjs";

export type Paws = {
  steer: number;
  go: boolean;
  run: boolean;
  back: boolean;
  jump: boolean;
};
type Place = ReturnType<typeof perches> & {
  /** The section of a tram that somebody stands in. */
  cabin: (
    x: number,
    z: number,
    y: number,
  ) => { x: number; z: number; angle: number } | undefined;
  /** Like ground, with people in the way. */
  step: (x: number, z: number, y?: number) => number;
};

/** A round shadow that stays on the ground when the cat leaves it. */
export function patch(scene: T.Scene) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d")!,
    g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, "rgba(25,20,23,.75)");
  g.addColorStop(0.5, "rgba(25,20,23,.4)");
  g.addColorStop(1, "rgba(25,20,23,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new T.Mesh(
    new T.PlaneGeometry(0.34, 0.72).rotateX(-Math.PI / 2),
    material,
  );
  mesh.rotation.order = "YXZ";
  scene.add(mesh);
  return {
    mesh,
    lay(
      x: number,
      z: number,
      y: number,
      angle: number,
      tilt: number,
      up: number,
    ) {
      mesh.position.set(x, y + 0.009, z);
      mesh.rotation.set(tilt, Math.PI - angle, 0);
      material.opacity = Math.max(0.15, 1 - up * 0.6);
    },
  };
}

/** Being a cat: what it does, and the eye that follows it. */
export function prowl(
  scene: T.Scene,
  cam: T.PerspectiveCamera,
  coat: Coat,
  { ground, ride, roof, step, leap, outward, cabin }: Place,
  start: { x: number; z: number; angle: number },
) {
  const floor = (x: number, z: number, at?: number) => {
    const y = ground(x, z, at);
    return y < Infinity ? y : undefined;
  };
  const cat = newCat(
    start.x,
    start.z,
    start.angle,
    floor(start.x, start.z) ?? 0,
  );
  const model = kitty(scene, coat),
    shade = patch(scene);
  let car: ReturnType<Place["cabin"]>,
    seat = { x: 0, z: 0, angle: 0 };
  let eyes = false,
    follow = cat.angle,
    away = 1.4,
    lift = 0.3,
    tilt = 0,
    aimY = cat.y,
    lookX = 0,
    lookY = 0,
    aside = 0,
    held = false;

  function tick(dt: number, paws: Paws) {
    // Whatever drives off under a cat takes it along.
    if (car && !cat.air) {
      const turned = car.angle - seat.angle,
        dx = cat.x - seat.x,
        dz = cat.z - seat.z,
        s = Math.sin(turned),
        c = Math.cos(turned);
      if (Math.hypot(car.x - seat.x, car.z - seat.z) < 3) {
        cat.x = car.x + dx * c + dz * s;
        cat.z = car.z - dx * s + dz * c;
        cat.angle -= turned;
        follow -= turned;
        const y = floor(cat.x, cat.z, cat.y);
        if (y !== undefined && Math.abs(y - cat.y) < 0.5) cat.y = y;
      }
    }
    stalk(cat, paws, dt, step, roof, leap);
    car = cat.air
      ? undefined
      : (cabin(cat.x, cat.z, cat.y) ?? ride(cat.x, cat.z, cat.y));
    if (car) seat = { x: car.x, z: car.z, angle: car.angle };

    // It lies along whatever is under its front and hind paws.
    const fx = Math.sin(cat.angle) * 0.16,
      fz = -Math.cos(cat.angle) * 0.16;
    const near = (y: number) => (Math.abs(y - cat.y) < 0.22 ? y : cat.y);
    const slope = cat.air
      ? 0
      : Math.atan(
          (near(ground(cat.x + fx, cat.z + fz, cat.y)) -
            near(ground(cat.x - fx, cat.z - fz, cat.y))) /
            0.32,
        );
    tilt = T.MathUtils.damp(tilt, slope, 12, dt);
    model.root.position.set(cat.x, cat.y, cat.z);
    model.root.rotation.set(-tilt, Math.PI - cat.angle, 0);
    model.animate(dt, cat);
    const under = floor(cat.x, cat.z, cat.y) ?? cat.y;
    shade.lay(
      cat.x,
      cat.z,
      under,
      cat.angle,
      -tilt,
      Math.max(0, cat.y - under),
    );
    look(dt);
  }

  function look(dt: number) {
    const turn = Math.atan2(
      Math.sin(cat.angle - follow),
      Math.cos(cat.angle - follow),
    );
    follow += turn * (1 - Math.exp(-(eyes ? 14 : 4.2) * dt));
    // Let go of the view and it swings back behind a walking cat.
    if (!held && Math.abs(cat.speed) > 0.3) {
      lookX = T.MathUtils.damp(lookX, 0, 2.2, dt);
      lookY = T.MathUtils.damp(lookY, 0, 2.2, dt);
    }
    aimY = T.MathUtils.damp(aimY, cat.y, cat.air ? 7 : 10, dt);
    // On a shelf the eye stays on the side of the street, clear of the wall.
    let want = 0;
    const open = eyes ? undefined : outward?.(cat.x, cat.z, cat.y);
    if (open !== undefined) {
      const off = follow + lookX - open,
        turned = Math.atan2(Math.sin(off), Math.cos(off));
      want = Math.sign(turned || 1) * Math.max(0, 1.75 - Math.abs(turned));
    }
    // A meal is worth seeing from the side.
    if (cat.eats) want = -1.35;
    aside = eyes ? 0 : T.MathUtils.damp(aside, want, cat.eats ? 2.2 : 5, dt);
    const a = follow + lookX + aside,
      s = Math.sin(a),
      c = -Math.cos(a);
    model.hideHead(eyes);
    if (eyes) {
      // Its paws belong to it: the eyes go wherever they go.
      aimY = cat.y;
      const f = Math.sin(cat.angle),
        g = -Math.cos(cat.angle),
        { sway } = model;
      cam.position.set(
        cat.x + f * 0.06 + g * sway.x,
        aimY + 0.36 + sway.y + tilt * 0.12,
        cat.z + g * 0.06 - f * sway.x,
      );
      cam.rotation.set(
        tilt * 0.8 - 0.3 + lookY,
        -a,
        sway.roll - cat.turn * 0.02,
        "YXZ",
      );
      return;
    }
    // Rise over a car or come closer rather than look through something.
    const back = 1.35 + Math.abs(cat.speed) * 0.075,
      eyeY = Math.max(aimY, cat.y - 0.25) + 0.27;
    const clear = (up: number) => {
      for (let k = 0.3; k <= back + 0.15; k += 0.1) {
        const flat = k * Math.cos(up);
        if (
          ground(cat.x - s * flat, cat.z - c * flat, eyeY) >
          eyeY + k * Math.sin(up) - 0.08
        )
          return Math.max(0.42, k - 0.16);
      }
      return back;
    };
    // Under a low ceiling it rather comes closer than up.
    const inside = roof(cat.x, cat.z) < Infinity;
    const level = 0.3 - lookY * 0.9;
    let up = level,
      room = clear(level);
    for (let k = 1; k <= 5 && room < (inside ? 0.75 : 1.05); k++) {
      const other = clear(level + k * 0.17);
      if (other > room + 0.1) [room, up] = [other, level + k * 0.17];
    }
    lift = held ? up : T.MathUtils.damp(lift, up, 7, dt);
    // In mid-leap the edge it clears is close; that is over in a moment.
    room = Math.max(cat.air ? 0.95 : 0.42, Math.min(room, clear(lift)));
    away = room < away ? room : T.MathUtils.damp(away, room, 3, dt);
    const flat = away * Math.cos(lift);
    cam.position.set(
      cat.x - s * flat,
      Math.min(
        eyeY + away * Math.sin(lift),
        roof(cat.x - s * flat, cat.z - c * flat) - 0.12,
        roof(cat.x, cat.z) - 0.12,
      ),
      cat.z - c * flat,
    );
    cam.rotation.set(-lift + 0.1, -a, 0, "YXZ");
  }

  return {
    cat,
    tick,
    get aboard() {
      return !!car;
    },
    get eyes() {
      return eyes;
    },
    swapView() {
      eyes = !eyes;
      lookX = lookY = 0;
    },
    /** Dragging over the picture looks around. */
    drag(dx: number, dy: number, down: boolean) {
      held = down;
      lookX += dx * 0.006;
      lookY = T.MathUtils.clamp(
        lookY + dy * 0.004,
        eyes ? -0.15 : -0.9,
        eyes ? 0.7 : 0.45,
      );
    },
    dispose() {
      model.dispose();
      scene.remove(shade.mesh);
    },
  };
}
