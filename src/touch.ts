import { axis } from "./math.mjs";
import { coarse } from "./quality";

const el = (id: string) => document.getElementById(id)!;

/**
 * On-screen steering, pedal, brake and bell. The controls show on touch-first
 * devices, and on any other device from its first touch
 * until its next key press.
 */
export function touchControls(change: () => void, bell: () => void) {
  /** `push` is up and down on the steering pad; cats and walkers use it. */
  const state = { steer: 0, push: 0, pedal: 0, brake: 0, active: false };
  const releases: (() => void)[] = [];
  const show = () => document.body.classList.add("touch");
  if (coarse) show();
  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") show();
  });
  // On a touch laptop, going back to the keyboard clears the screen again.
  window.addEventListener("keydown", () => {
    if (coarse || !document.body.classList.contains("touch")) return;
    releases.forEach((release) => release());
    document.body.classList.remove("touch");
  });

  // Each control follows its own finger, so steering and pedalling combine.
  function hold(
    node: HTMLElement,
    move: (e: PointerEvent) => void,
    end: () => void,
  ) {
    let pointer: number | undefined;
    const sync = () => {
      state.active = !!(
        state.steer ||
        state.push ||
        state.pedal ||
        state.brake
      );
      change();
    };
    const release = () => {
      if (pointer === undefined) return;
      pointer = undefined;
      node.classList.remove("held");
      end();
      sync();
    };
    node.onpointerdown = (e) => {
      if (pointer !== undefined || e.button) return;
      e.preventDefault();
      pointer = e.pointerId;
      node.setPointerCapture(pointer);
      node.classList.add("held");
      move(e);
      sync();
    };
    node.onpointermove = (e) => {
      if (e.pointerId !== pointer) return;
      move(e);
      sync();
    };
    node.onpointerup =
      node.onpointercancel =
      node.onlostpointercapture =
        (e) => {
          if (e.pointerId === pointer) release();
        };
    releases.push(release);
  }

  const pad = el("steer"),
    knob = el("knob");
  hold(
    pad,
    (e) => {
      const box = pad.getBoundingClientRect();
      const range = (box.width - knob.offsetWidth) / 2;
      const offset = e.clientX - box.left - box.width / 2;
      state.steer = axis(offset, range);
      const shift = Math.max(-range, Math.min(range, offset));
      const rise = e.clientY - box.top - box.height / 2;
      state.push = axis(-rise, 42);
      const lift = /\b(cat|foot)\b/.test(document.body.className)
        ? Math.max(-22, Math.min(22, rise))
        : 0;
      knob.style.transform = `translate(${shift}px, ${lift}px)`;
    },
    () => {
      state.steer = state.push = 0;
      knob.style.transform = "";
    },
  );
  for (const name of ["pedal", "brake"] as const)
    hold(
      el(name),
      () => (state[name] = 1),
      () => (state[name] = 0),
    );

  // Browsers skip click for a second finger, so ring on pointerup instead.
  // A click without a pointer (detail 0) comes from a keyboard or reader.
  el("bell").onpointerup = bell;
  el("bell").onclick = (e) => {
    if (!e.detail) bell();
  };
  el("touch").oncontextmenu = (e) => e.preventDefault();

  return Object.assign(state, {
    release: () => releases.forEach((release) => release()),
  });
}
