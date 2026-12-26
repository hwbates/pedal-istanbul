import * as T from "three";
import type { City } from "./world";
import { companion } from "./companion";
import type { Clip } from "./crowd";
import { coats, kitty } from "./kitty";
import { nameTag } from "./nameTag";
import { patch } from "./prowl";

/** x, z, heading, speed; a cat adds its height and the number of its coat,
 * somebody on foot height and 0. */
export type Position = [number, number, number, number, number?, number?];
export type Riders = Parameters<typeof companion>[2];
export type Actors = {
  place: T.Matrix4;
  style: number;
  clip: Clip;
  turn: number;
  x: number;
  z: number;
  meters?: number;
  walking?: number;
}[];
/** What each seat of a room looks like, and what it is called without a name. */
export const looks = [
  { name: "Mavi", colour: "#1273cf", style: 7 },
  { name: "Mor", colour: "#8237c9", style: 1 },
  { name: "Pembe", colour: "#d62f80", style: 6 },
  { name: "Yeşil", colour: "#2c8f3f", style: 3 },
];

/** Somebody else in the room: on a bicycle, on foot or as a cat. */
export function friend(
  scene: T.Scene,
  /** Drawn after the street, out of reach of its light. */
  tags: T.Scene,
  city: City,
  riders: Riders,
  actors: Actors,
  seat: number,
) {
  const { colour, style } = looks[seat];
  const tag = nameTag(tags, colour);
  let name = "",
    peer: Position | undefined,
    avatar: ReturnType<typeof companion> | undefined,
    pet: { coat: number; model: ReturnType<typeof kitty> } | undefined,
    shade: ReturnType<typeof patch> | undefined;
  let first = true,
    x = 0,
    z = 0,
    angle = 0,
    height = 0;
  const walker = {
    place: new T.Matrix4(),
    style,
    clip: "idle" as Clip,
    turn: 0,
    x: Infinity,
    z: 0,
    meters: 0,
    walking: 0,
  };
  actors.push(walker);
  function dress(coat = 0) {
    if (pet?.coat === (coat || undefined)) return;
    pet?.model.dispose();
    pet = coat ? { coat, model: kitty(scene, coats[coat - 1]) } : undefined;
    if (coat) shade ??= patch(scene);
    if (shade) shade.mesh.visible = !!pet;
  }
  return {
    seat,
    colour,
    get name() {
      return name;
    },
    get peer() {
      return peer;
    },
    call(text: string) {
      name = text || looks[seat].name;
      tag.write(name);
    },
    hear(p: Position) {
      avatar ??= companion(scene, city.terrain, riders, style, colour);
      peer = p;
      dress(p[5]);
    },
    /** The seat is empty; whoever takes it next finds the models ready. */
    leave() {
      peer = undefined;
      first = true;
      walker.x = Infinity;
      avatar?.show(false);
      tag.show(false);
      dress();
    },
    /** Follows what was heard; true while the picture has to change. */
    update(dt: number, u: number, v: number) {
      if (!peer || !avatar) return false;
      const [a, b, yaw, speed] = peer;
      const gap = Math.hypot(a - x, b - z);
      const jump = first || gap > 10;
      const f = jump ? 1 : 1 - Math.exp(-dt * 14);
      x += (a - x) * f;
      z += (b - z) * f;
      angle += Math.atan2(Math.sin(yaw - angle), Math.cos(yaw - angle)) * f;
      const distance = Math.hypot(x - u, z - v),
        meters = jump ? 0 : gap * f * Math.sign(speed);
      const walks = peer[5] === 0;
      avatar.show(!pet && !walks && distance > 1.1 && distance < 160);
      avatar.move(x, z, angle, meters);
      const old = height;
      if (pet || walks) {
        const to = peer[4]!;
        height = jump || Math.abs(to - old) > 6 ? to : old + (to - old) * f;
      } else height = avatar.root.position.y;
      if (pet) {
        const { root } = pet.model;
        const rise = dt > 0 && !jump ? (height - old) / dt : 0;
        root.visible = shade!.mesh.visible = distance > 0.3 && distance < 90;
        root.position.set(x, height, z);
        root.rotation.set(0, Math.PI - angle, 0);
        pet.model.animate(dt, {
          speed,
          turn: 0,
          air: Math.abs(rise) > 1.6,
          rise,
        });
        shade!.lay(x, z, height, angle, 0, 0);
      }
      walker.x = walks && distance > 0.6 ? x : Infinity;
      if (walks) {
        walker.z = z;
        walker.meters += meters;
        walker.walking +=
          (Math.min(1, Math.abs(speed)) - walker.walking) *
          (1 - Math.exp(-dt * 8));
        walker.turn = (walker.turn + dt / 5) % 1;
        walker.place.makeRotationY(Math.PI - angle).setPosition(x, height, z);
      }
      tag.show(distance > 1.1 && distance < 120);
      tag.move(x, height + (pet ? 0.62 : 2.02), z, distance);
      first = false;
      return (
        !!pet || walks || gap > 0.005 || Math.abs(Math.sin(yaw - angle)) > 0.001
      );
    },
    /** The arrow on the map, around a map centred on u, v. */
    draw(ctx: CanvasRenderingContext2D, u: number, v: number, s: number) {
      if (!peer) return;
      ctx.save();
      ctx.translate((x - u) * s, (z - v) * s);
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = colour;
      ctx.strokeStyle = "white";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(19, 18);
      ctx.lineTo(0, 11);
      ctx.lineTo(-19, 18);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
      ctx.font = "bold 24px system-ui";
      ctx.textAlign = "center";
      ctx.lineWidth = 6;
      ctx.strokeStyle = "white";
      ctx.fillStyle = colour;
      ctx.strokeText(name, 0, 52);
      ctx.fillText(name, 0, 52);
      ctx.restore();
    },
  };
}
