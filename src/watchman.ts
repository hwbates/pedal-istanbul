import * as T from "three";
import type { Clip } from "./crowd";
import { patrol } from "./lanterns.mjs";
import { heightAt } from "./terrain.mjs";
import type { City } from "./world";

const PACE = 1.05;
const bend = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The bekçi: at night he walks his round and whistles, so that people know. */
export function watchman(city: City) {
  const round = patrol(city);
  if (!round) return;
  const actor = {
    place: new T.Matrix4(),
    style: 7,
    clip: "idle" as Clip,
    turn: 0,
    x: Infinity,
    z: 0,
    meters: 0,
    walking: 0,
    dye: [0.3, 0.36, 0.52],
    cap: true,
  };
  let on = false,
    d = 0,
    angle = 0,
    next = 4,
    greets = 0,
    known = 0,
    answer = 0;
  return {
    actor,
    round,
    get on() {
      return on;
    },
    /** Height of the lamp in his hand, and where he looks. */
    get torch() {
      return {
        x: actor.x + Math.sin(angle) * 0.35,
        y: heightAt(city.terrain, actor.x, actor.z) + 1.15,
        z: actor.z + Math.cos(angle) * 0.35,
        angle,
      };
    },
    get greets() {
      return greets > 0;
    },
    /** He sets out within earshot, ahead of whoever is there. */
    duty(is: boolean, x = 0, z = 0) {
      on = is;
      greets = known = answer = 0;
      next = 3;
      if (!is) return void (actor.x = Infinity);
      let best = Infinity;
      for (let s = 0; s < round.length; s += 4) {
        const p = round.at(s),
          off = Math.abs(Math.hypot(p.x - x, p.z - z) - 45);
        if (off < best) [best, d] = [off, s];
      }
      ({ x: actor.x, z: actor.z, angle } = round.at(d));
    },
    /** A bell or a miaow in the dark gets an answer. */
    hears(x: number, z: number) {
      if (on && !answer && Math.hypot(actor.x - x, actor.z - z) < 90) {
        answer = 0.9;
        // One whistle at a time.
        next = 20;
      }
    },
    /** `whistle` is told whether the call is a long one. */
    tick(
      dt: number,
      x: number,
      z: number,
      whistle: (x: number, z: number, long: boolean) => void,
    ) {
      if (!on) return;
      const far = Math.hypot(actor.x - x, actor.z - z);
      known = Math.max(0, known - dt);
      greets = Math.max(0, greets - dt);
      if (far < 4.5 && !known) {
        greets = 4.5;
        known = 45;
      }
      const to = round.at(d),
        ahead =
          (x - actor.x) * Math.sin(to.angle) +
          (z - actor.z) * Math.cos(to.angle);
      const waits = greets > 0 || (far < 1.3 && ahead > 0);
      if (!waits) d += PACE * dt;
      const p = round.at(d),
        want = greets > 0 ? Math.atan2(x - p.x, z - p.z) : p.angle;
      angle += bend(want - angle) * (1 - Math.exp(-dt * 5));
      actor.walking = T.MathUtils.damp(actor.walking, waits ? 0 : 1, 7, dt);
      actor.meters = d;
      actor.clip = greets > 0 ? "wave" : "idle";
      actor.turn = (actor.turn + dt * 0.4) % 1;
      actor.x = p.x;
      actor.z = p.z;
      actor.place
        .makeRotationY(angle)
        .setPosition(p.x, heightAt(city.terrain, p.x, p.z) + 0.055, p.z);
      if (answer > 0 && (answer -= dt) <= 0) {
        answer = 0;
        whistle(p.x, p.z, false);
      } else if ((next -= dt) < 0) {
        next = 20 + Math.random() * 12;
        whistle(p.x, p.z, true);
      }
    },
  };
}
