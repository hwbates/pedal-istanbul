import * as T from "three";
import type { City } from "./world";
import { companion } from "./companion";
import type { Clip } from "./crowd";
import { coats, kitty } from "./kitty";
import { patch } from "./prowl";
import { isCode, makeCode, readCode } from "./invite.mjs";

/** x, z, heading, speed; a cat adds its height and the number of its coat,
 * somebody on foot height and 0. */
type Position = [number, number, number, number, number?, number?];
const el = (name: string) => document.getElementById(name)!;
export function together(
  scene: T.Scene,
  city: City,
  riders: Parameters<typeof companion>[2],
  actors: {
    place: T.Matrix4;
    style: number;
    clip: Clip;
    turn: number;
    x: number;
    z: number;
    meters?: number;
    walking?: number;
  }[],
  position: () => Position,
  meet: (p: Position) => void,
  refresh: () => void,
) {
  const dialog = el("pairDialog") as HTMLDialogElement;
  const link = el("invitation") as HTMLInputElement;
  el("localOnly").hidden = !["localhost", "127.0.0.1", "[::1]"].includes(
    location.hostname,
  );
  const badge = el("pairStatus");
  let socket: WebSocket | undefined,
    room = "",
    peer: Position | undefined,
    avatar: ReturnType<typeof companion> | undefined;
  let retry = 0,
    timer = 0,
    attempt = 0,
    follow = false,
    first = true,
    // Opening a new room needs an empty one, a typed code somebody in it.
    wants: "empty" | "friend" | undefined;
  let x = 0,
    z = 0,
    angle = 0;
  // A friend who goes as a cat.
  let pet: { coat: number; model: ReturnType<typeof kitty> } | undefined,
    shade: ReturnType<typeof patch> | undefined,
    height = 0;
  // A friend who has got off the bicycle.
  const walker = {
    place: new T.Matrix4(),
    style: 7,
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
    shade ??= patch(scene);
    shade.mesh.visible = !!pet;
  }
  function status(text: string, connected = false) {
    badge.textContent = text;
    badge.hidden = !room;
    el("pairTitle").textContent = text || "Birlikte sür";
    el("pairInvite").hidden = !connected;
    el("makeRoom").hidden = !!room;
    el("leaveRoom").hidden = !room;
    el("pairIntro").hidden = el("joinRoom").hidden = !!room;
    el("copyRide").textContent = "Bağlantıyı kopyala";
    refresh();
  }
  function removePeer() {
    peer = undefined;
    walker.x = Infinity;
    avatar?.show(false);
    dress();
    el("meet").hidden = true;
    refresh();
  }
  function changeRoom(code: string) {
    room = code;
    const url = new URL(location.href);
    url.hash = code ? "oda=" + code : "";
    history.replaceState(null, "", url);
    link.value = url.href;
    el("roomCode").textContent = code.length > 5 ? "" : code;
  }
  function disconnect() {
    clearTimeout(retry);
    clearInterval(timer);
    const prev = socket;
    socket = undefined;
    prev?.close();
    removePeer();
  }
  function connect() {
    disconnect();
    status(attempt ? "Tekrar bağlanıyor…" : "Bağlanıyor…");
    const endpoint = new URL(
      import.meta.env.VITE_RIDE_URL || "/ride",
      location.href,
    );
    endpoint.protocol =
      endpoint.protocol === "https:" || endpoint.protocol === "wss:"
        ? "wss:"
        : "ws:";
    const ws = (socket = new WebSocket(endpoint));
    ws.onopen = () => {
      if (socket === ws) ws.send(room);
    };
    let previous = "";
    const send = () => {
      if (ws.readyState !== WebSocket.OPEN || ws.bufferedAmount > 4096) return;
      const data = JSON.stringify(position());
      if (previous !== data) {
        ws.send(data);
        previous = data;
      }
    };
    ws.onmessage = (event) => {
      if (ws !== socket) return;
      const data = JSON.parse(event.data);
      if (data.type === "joined") {
        attempt = 0;
        if (wants === "empty" && data.second) return open();
        if (wants === "friend" && !data.second) {
          disconnect();
          changeRoom("");
          status("Bu kodla açık oda yok");
          return;
        }
        wants = undefined;
        status("Arkadaşın bekleniyor", true);
        if (!data.second) send();
        timer = window.setInterval(send, 80);
      } else if (data.type === "left") {
        removePeer();
        status("Arkadaşın ayrıldı", true);
      } else if (Array.isArray(data)) {
        if (!peer) {
          avatar ??= companion(scene, city.terrain, riders);
          status("Birlikte sürüş · 2/2", true);
          el("meet").hidden = false;
          first = true;
        }
        peer = data as Position;
        dress(peer[5]);
        if (follow) {
          follow = false;
          meet(peer);
          send();
        }
        refresh();
      }
    };
    ws.onclose = (e) => {
      if (socket !== ws) return;
      clearInterval(timer);
      removePeer();
      if (e.code === 4001 || ++attempt > 4) {
        changeRoom("");
        status(
          e.code === 4001
            ? "Oda dolu · En fazla iki kişi"
            : "Bağlantı kurulamadı",
        );
        if (!dialog.open) dialog.showModal();
        return;
      }
      status("Bağlantı kesildi · Tekrar deneniyor");
      retry = window.setTimeout(connect, 1000 * attempt);
    };
  }
  el("pair").onclick = badge.onclick = () => dialog.showModal();
  function open() {
    changeRoom(makeCode());
    wants = "empty";
    follow = false;
    attempt = 0;
    connect();
  }
  el("makeRoom").onclick = open;
  const typed = el("joinCode") as HTMLInputElement;
  typed.oninput = () => {
    typed.value = readCode(typed.value);
    typed.setCustomValidity("");
  };
  (el("joinRoom") as HTMLFormElement).onsubmit = (e) => {
    e.preventDefault();
    const code = readCode(typed.value);
    if (!isCode(code)) {
      typed.setCustomValidity("Kod 5 harf ve rakamdan oluşur");
      typed.reportValidity();
      return;
    }
    typed.value = "";
    typed.blur();
    changeRoom(code);
    wants = "friend";
    follow = true;
    attempt = 0;
    connect();
  };
  el("leaveRoom").onclick = () => {
    disconnect();
    changeRoom("");
    status("");
    dialog.close();
  };
  el("meet").onclick = () => {
    if (peer) meet(peer);
    dialog.close();
  };
  el("pairClose").onclick = () => dialog.close();
  el("copyRide").onclick = async () => {
    try {
      await navigator.clipboard.writeText(link.value);
      el("copyRide").textContent = "Kopyalandı ✓";
    } catch {
      link.select();
      el("copyRide").textContent = "Seçili bağlantıyı kopyala";
    }
  };
  link.onclick = () => link.select();
  window.addEventListener("pagehide", disconnect);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && room) connect();
  });
  function joinFromLink() {
    const id = location.hash.startsWith("#oda=") && readCode(location.hash);
    if (id && isCode(id)) {
      if (id === room) return;
      changeRoom(id);
      wants = undefined;
      attempt = 0;
      follow = true;
      connect();
    } else {
      disconnect();
      room = "";
      status("");
    }
  }
  window.addEventListener("hashchange", joinFromLink);
  joinFromLink();
  function update(dt: number) {
    if (!peer || !avatar) return false;
    const [a, b, yaw, speed] = peer;
    const gap = Math.hypot(a - x, b - z);
    const f = first || gap > 10 ? 1 : 1 - Math.exp(-dt * 14);
    x += (a - x) * f;
    z += (b - z) * f;
    angle += Math.atan2(Math.sin(yaw - angle), Math.cos(yaw - angle)) * f;
    first = false;
    const [u, v] = position();
    const distance = Math.hypot(x - u, z - v);
    const walks = peer[5] === 0;
    avatar.show(!pet && !walks && distance > 1.1 && distance < 160);
    if (pet) {
      const { root } = pet.model;
      const to = peer[4]!,
        old = height;
      height =
        gap > 10 || Math.abs(to - height) > 6 ? to : old + (to - old) * f;
      const rise = dt > 0 ? (height - old) / dt : 0;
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
      walker.meters += gap > 10 ? 0 : gap * f * Math.sign(speed);
      walker.walking +=
        (Math.min(1, Math.abs(speed)) - walker.walking) *
        (1 - Math.exp(-dt * 8));
      walker.turn = (walker.turn + dt / 5) % 1;
      height =
        Math.abs(peer[4]! - height) > 6
          ? peer[4]!
          : height + (peer[4]! - height) * f;
      walker.place.makeRotationY(Math.PI - angle).setPosition(x, height, z);
    }
    avatar.move(x, z, angle, gap > 10 ? 0 : gap * f * Math.sign(speed));
    const label = "Birlikte · " + Math.round(distance) + " m";
    if (badge.textContent !== label) badge.textContent = label;
    return (
      !!pet || walks || gap > 0.005 || Math.abs(Math.sin(yaw - angle)) > 0.001
    );
  }
  function draw(
    ctx: CanvasRenderingContext2D,
    u: number,
    v: number,
    s: number,
  ) {
    if (!peer) return;
    ctx.save();
    ctx.translate((x - u) * s, (z - v) * s);
    ctx.rotate(angle);
    ctx.fillStyle = "#0079c6";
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
  }
  return { dialog, update, draw };
}
