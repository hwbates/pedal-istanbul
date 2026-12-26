import * as T from "three";
import type { City } from "./world";
import {
  friend,
  looks,
  type Actors,
  type Position,
  type Riders,
} from "./friend";
import {
  isCode,
  makeCode,
  nameLength,
  readCode,
  readName,
  seats,
} from "./invite.mjs";

type Member = { seat: number; name: string };
type News =
  | { type: "joined"; seat: number; night: boolean; riders: Member[] }
  | ({ type: "rider" } & Member)
  | { type: "left"; seat: number }
  | { type: "hour"; night: boolean };
const el = (name: string) => document.getElementById(name)!;
export function together(
  scene: T.Scene,
  city: City,
  riders: Riders,
  actors: Actors,
  position: () => Position,
  meet: (p: Position) => void,
  refresh: () => void,
  /** The room has its own hour. */
  hour: (night: boolean) => void,
) {
  const dialog = el("pairDialog") as HTMLDialogElement;
  const link = el("invitation") as HTMLInputElement;
  el("localOnly").hidden = !["localhost", "127.0.0.1", "[::1]"].includes(
    location.hostname,
  );
  const badge = el("pairStatus");
  let socket: WebSocket | undefined,
    room = "",
    joined = false,
    seat = 0;
  /** The others, by seat; the models of a seat are kept for the next one. */
  const tags = new T.Scene();
  const all: ReturnType<typeof friend>[] = [],
    here = new Set<ReturnType<typeof friend>>();
  let retry = 0,
    timer = 0,
    attempt = 0,
    follow = false,
    // Opening a new room needs an empty one, a typed code somebody in it.
    wants: "empty" | "friend" | undefined;
  const called = el("riderName") as HTMLInputElement;
  let name = readName(localStorage.getItem("isim"));
  called.value = name;
  called.maxLength = nameLength;
  const send = (data: unknown) => {
    if (joined && socket?.readyState === WebSocket.OPEN)
      socket.send(JSON.stringify(data));
  };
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
  const away = ([a, b]: Position) => {
    const [u, v] = position();
    return Math.round(Math.hypot(a - u, b - v));
  };
  /** Who is in the room, with a way to each of them. */
  function roster() {
    called.placeholder = joined ? looks[seat].name : "İsmin";
    const rows = [...here]
      .sort((a, b) => a.seat - b.seat)
      .map((one) => {
        const row = document.createElement("li"),
          dot = document.createElement("i"),
          who = document.createElement("span"),
          far = document.createElement("small"),
          go = document.createElement("button");
        dot.style.background = one.colour;
        who.textContent = one.name;
        go.textContent = "Yanına git";
        go.onclick = () => {
          if (one.peer) meet(one.peer);
          dialog.close();
        };
        row.append(dot, who, far, go);
        return { one, row, far, go };
      });
    el("crew").replaceChildren(...rows.map((r) => r.row));
    el("crew").hidden = !rows.length;
    measure = () => {
      for (const { one, far, go } of rows) {
        far.textContent = one.peer ? away(one.peer) + " m" : "";
        go.disabled = !one.peer;
      }
    };
    measure();
  }
  let measure = () => {};
  function count() {
    roster();
    status(
      here.size
        ? `Birlikte · ${here.size + 1}/${seats}`
        : "Arkadaşların bekleniyor",
      true,
    );
  }
  function empty() {
    joined = false;
    for (const one of here) one.leave();
    here.clear();
    roster();
    refresh();
  }
  function welcome({ seat: k, name: text }: Member) {
    const one = (all[k] ??= friend(scene, tags, city, riders, actors, k));
    one.call(text);
    here.add(one);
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
    empty();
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
      if (socket === ws) ws.send(JSON.stringify({ room, name }));
    };
    let previous = "";
    const share = () => {
      if (ws.bufferedAmount > 4096) return;
      const data = position();
      if (previous === (previous = data.join())) return;
      send(data);
    };
    ws.onmessage = (event) => {
      if (ws !== socket) return;
      const data: News | [number, ...Position] = JSON.parse(event.data);
      if (Array.isArray(data)) {
        const [k, ...p] = data,
          one = all[k];
        if (!one || !here.has(one)) return;
        const known = one.peer;
        one.hear(p);
        if (follow) {
          follow = false;
          meet(p);
          share();
        }
        if (!known || dialog.open) measure();
        refresh();
      } else if (data.type === "joined") {
        const others = data.riders.length > 0;
        attempt = 0;
        if (wants === "empty" && others) return open();
        if (wants === "friend" && !others) {
          disconnect();
          changeRoom("");
          status("Bu kodla açık oda yok");
          return;
        }
        wants = undefined;
        joined = true;
        seat = data.seat;
        data.riders.forEach(welcome);
        hour(data.night);
        count();
        // Whoever is about to be taken to a friend has no place to tell yet.
        if (!others) follow = false;
        if (!follow) share();
        timer = window.setInterval(share, 80);
      } else if (data.type === "rider") {
        welcome(data);
        count();
      } else if (data.type === "left") {
        const one = all[data.seat];
        one?.leave();
        here.delete(one);
        count();
      } else if (data.type === "hour") hour(data.night);
    };
    ws.onclose = (e) => {
      if (socket !== ws) return;
      clearInterval(timer);
      empty();
      if (e.code === 4001 || ++attempt > 4) {
        changeRoom("");
        status(
          e.code === 4001
            ? `Oda dolu · En fazla ${seats} kişi`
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
  /** Everybody else hears the new name at once. */
  function rename() {
    const text = readName(called.value);
    called.value = text;
    if (text === name) return;
    name = text;
    localStorage.setItem("isim", name);
    send({ name });
  }
  called.onchange = rename;
  called.onkeydown = (e) => {
    if (e.key === "Enter") called.blur();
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
    if (!here.size) return false;
    const [u, v] = position();
    let moved = false,
      nearest: ReturnType<typeof friend> | undefined,
      least = Infinity;
    for (const one of here) {
      if (one.update(dt, u, v)) moved = true;
      if (!one.peer) continue;
      const far = away(one.peer);
      if (far < least) {
        least = far;
        nearest = one;
      }
    }
    if (nearest) {
      const label = `${here.size + 1}/${seats} · ${nearest.name} ${least} m`;
      if (badge.textContent !== label) badge.textContent = label;
    }
    return moved;
  }
  return {
    dialog,
    update,
    /** The names, once the street is on the screen. */
    names(renderer: T.WebGLRenderer, camera: T.Camera) {
      if (![...here].some((one) => one.peer)) return;
      renderer.autoClear = false;
      renderer.render(tags, camera);
    },
    draw(ctx: CanvasRenderingContext2D, u: number, v: number, s: number) {
      for (const one of here) one.draw(ctx, u, v, s);
    },
    /** Asks the room for another hour; false when there is no room to ask. */
    turn(night: boolean) {
      if (!joined || socket?.readyState !== WebSocket.OPEN) return false;
      send({ night });
      return true;
    },
  };
}
