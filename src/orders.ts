import { arrive } from "./courier.mjs";
import type { P } from "./world";
export type Job = {
  title: string;
  street: string;
  path: P[];
  stops: number[];
  meters: number;
  points: number;
  seconds: number;
  bonus: number;
  parcel: string;
  recipients: { p: P; style: number }[];
};
export type Delivery = { job: Job | null; index: number };
const el = (id: string) => document.getElementById(id)!;
const storageKey = "pedal-istanbul.score.v1";
export function orders(
  jobs: Job[],
  spawn: (a: P, b: P) => void,
  pause: () => void,
) {
  const state = {
    job: null as Job | null,
    index: 0,
    score: 0,
    elapsed: 0,
    earnedBonus: 0,
  };
  const delivery: Delivery = { job: null, index: 0 };
  const board = el("orders") as HTMLDialogElement;
  const mode = document.querySelector("header small")!;
  const status = el("orderStatus");
  let timeout = 0;
  try {
    const value = Number(localStorage.getItem(storageKey));
    if (Number.isSafeInteger(value) && value >= 0) state.score = value;
  } catch {
    /* Storage is optional. */
  }
  function show() {
    window.clearTimeout(timeout);
    status.hidden = !state.job;
    el("points").textContent = String(state.score);
    el("total").textContent = state.score + " puan";
    mode.textContent = state.job ? "BALAT · KURYE" : "BALAT · SERBEST SÜRÜŞ";
    el("cancelOrder").hidden = !state.job;
    document.body.classList.toggle("delivering", !!state.job);
  }
  function cancel() {
    delivery.job = null;
    state.job = null;
    show();
  }
  function open() {
    pause();
    board.showModal();
  }
  el("jobs").onclick = open;
  el("resume").onclick = () => board.close();
  el("cancelOrder").onclick = () => {
    cancel();
    board.close();
  };
  for (const job of jobs) {
    const button = document.createElement("button");
    const title = document.createElement("span"),
      info = document.createElement("span"),
      reward = document.createElement("strong");
    title.textContent = job.title;
    info.textContent =
      job.street + " · " + job.meters + " m · " + job.stops.length + " durak";
    reward.textContent = "+" + job.points;
    const bonus = document.createElement("span");
    bonus.className = "bonus";
    bonus.textContent = job.seconds + " sn içinde +" + job.bonus + " bonus";
    button.append(title, info, reward, bonus);
    button.onclick = () => {
      board.close();
      state.job = job;
      state.index = 0;
      state.elapsed = 0;
      delivery.job = job;
      delivery.index = 0;
      show();
      spawn(job.path[0], job.path[1]);
    };
    el("routes").append(button);
  }
  function tick(x: number, z: number, dt: number, distance: number) {
    const job = state.job;
    if (!job) return false;
    const before = Math.ceil(job.seconds - state.elapsed);
    if (distance > 0) state.elapsed += dt;
    if (!arrive(state, x, z))
      return before > 0 && before !== Math.ceil(job.seconds - state.elapsed);
    delivery.index = state.index;
    if (!state.job) {
      show();
      let saved = true;
      try {
        localStorage.setItem(storageKey, String(state.score));
      } catch {
        saved = false;
      }
      status.hidden = false;
      el("bearing").style.transform = "";
      el("bearing").textContent = "✓";
      el("remaining").textContent =
        "Teslim edildi · +" +
        (job.points + state.earnedBonus) +
        " puan" +
        (state.earnedBonus ? " (+" + state.earnedBonus + " bonus)" : "") +
        (saved ? "" : " (bu oturum)");
      timeout = window.setTimeout(() => {
        delivery.job = null;
        status.hidden = true;
      }, 4500);
    }
    return true;
  }
  function draw(
    c: CanvasRenderingContext2D,
    x: number,
    z: number,
    angle: number,
    s: number,
  ) {
    const { job, index } = state;
    if (!job) return;
    const next = job.stops[index],
      [a, b] = job.path[next];
    el("remaining").textContent =
      job.title +
      " · " +
      (index + 1) +
      "/" +
      job.stops.length +
      " · " +
      Math.ceil(Math.hypot(a - x, b - z)) +
      " m";
    const left = Math.ceil(job.seconds - state.elapsed);
    el("deadline").textContent =
      left > 0
        ? left + " sn · +" + job.bonus + " bonus"
        : "Temel puan · +" + job.points;
    el("bearing").textContent = "↑";
    el("bearing").style.transform =
      "rotate(" + (Math.atan2(a - x, z - b) - angle) + "rad)";
    c.save();
    c.scale(s, s);
    c.translate(-x, -z);
    c.lineJoin = "round";
    c.beginPath();
    for (const p of job.path.slice(job.stops[index - 1] ?? 0)) c.lineTo(...p);
    c.strokeStyle = "#00756a";
    c.lineWidth = 10 / s;
    c.stroke();
    c.beginPath();
    c.arc(a, b, 19 / s, 0, 2 * Math.PI);
    c.fillStyle = "#ffbd49";
    c.fill();
    c.strokeStyle = "#17373c";
    c.lineWidth = 5 / s;
    c.stroke();
    c.restore();
  }
  show();
  return {
    draw,
    tick,
    cancel,
    open,
    board,
    delivery,
    get count() {
      return state.job ? state.job.stops.length - state.index : 0;
    },
  };
}
