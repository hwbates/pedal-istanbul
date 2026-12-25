import type * as T from "three";
import type { City } from "./world";
import { companion } from "./companion";

type Position = [number, number, number, number];
const el = (name: string) => document.getElementById(name)!;
export function together(
  scene: T.Scene,
  city: City,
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
    first = true;
  let x = 0,
    z = 0,
    angle = 0;
  function status(text: string, connected = false) {
    badge.textContent = text;
    badge.hidden = !room;
    el("pairTitle").textContent = text || "Birlikte sür";
    el("pairInvite").hidden = !connected;
    el("makeRoom").hidden = !!room;
    el("leaveRoom").hidden = !room;
    el("pairIntro").hidden = !!room;
    el("copyRide").textContent = "Bağlantıyı kopyala";
    refresh();
  }
  function removePeer() {
    peer = undefined;
    if (avatar) avatar.root.visible = false;
    el("meet").hidden = true;
    refresh();
  }
  function changeRoom(code: string) {
    room = code;
    const url = new URL(location.href);
    url.hash = code ? "oda=" + code : "";
    history.replaceState(null, "", url);
    link.value = url.href;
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
        status("Arkadaşın bekleniyor", true);
        if (!data.second) send();
        timer = window.setInterval(send, 80);
      } else if (data.type === "left") {
        removePeer();
        status("Arkadaşın ayrıldı", true);
      } else if (Array.isArray(data)) {
        if (!peer) {
          avatar ??= companion(scene, city.terrain);
          status("Birlikte sürüş · 2/2", true);
          el("meet").hidden = false;
          first = true;
        }
        peer = data as Position;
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
  el("makeRoom").onclick = () => {
    changeRoom(
      Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join(""),
    );
    follow = false;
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
    const id = location.hash.match(/^#oda=([0-9a-f]{32})$/)?.[1];
    if (id && id !== room) {
      changeRoom(id);
      attempt = 0;
      follow = true;
      connect();
    } else if (!id) {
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
    avatar.root.visible = distance > 1.1 && distance < 160;
    avatar.move(x, z, angle, gap > 10 ? 0 : gap * f * Math.sign(speed));
    const label = "Birlikte · " + Math.round(distance) + " m";
    if (badge.textContent !== label) badge.textContent = label;
    return gap > 0.005 || Math.abs(Math.sin(yaw - angle)) > 0.001;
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
