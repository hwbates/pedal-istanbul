import type { City, P } from "./world";
import { near } from "./math.mjs";
import { takes } from "./takes.mjs";
import { radio } from "./radio";

type Name = keyof typeof takes;
type Info = { loop?: number; cuts?: number[][] };
/** What moves and can be heard; world.ts keeps these up to date. */
export type Noises = {
  cars: { x: number; z: number; angle: number; speed: number }[];
  trams: {
    /** 0 shut, 1 open. */
    doors: number;
    on: boolean;
    speed: number;
    sections: { x: number; z: number }[];
  }[];
  /** People close by; `beat` counts their steps. */
  people: { id: number; x: number; z: number; beat: number }[];
  ferry: { x: number; z: number };
};
type Rider = {
  x: number;
  z: number;
  angle: number;
  speed: number;
  pedal: boolean;
  /** On four paws, which make no noise. */
  cat?: boolean;
  /** On foot: shoes instead of tyres. */
  foot?: boolean;
  /** Past midnight, when the street has gone to bed. */
  night?: boolean;
  /** In the bookshop: 0 is the street, 1 the room; and how near its radio is. */
  room?: number;
  radio?: number;
};

const LEAD = 0.1;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Full within `close` metres, silent from `reach` on. */
const fade = (distance: number, close: number, reach: number) =>
  clamp(1 - (distance - close) / (reach - close)) ** 2;

/** Everything one hears. Nothing loads before the first touch or key. */
export function sound(city: City, noises: Noises) {
  let ctx: AudioContext | undefined,
    out: GainNode,
    street: BiquadFilterNode,
    muffle: GainNode;
  let play: ReturnType<typeof radio> | undefined;
  let muted = localStorage.getItem("ses") === "kapalı";
  let quiet = false,
    ringing = false;
  const buffers: Partial<Record<Name, AudioBuffer>> = {};

  async function load(name: Name) {
    const file = await fetch(`/sounds/${name}.m4a`);
    if (!file.ok) throw new Error(`${name}: ${file.status}`);
    const b = await ctx!.decodeAudioData(await file.arrayBuffer());
    const { loop } = takes[name] as Info;
    if (loop) {
      // What follows the loop fades out over its beginning, so no seam is heard.
      const a = Math.round(LEAD * b.sampleRate),
        n = Math.round(loop * b.sampleRate),
        f = Math.min(a, b.length - a - n);
      for (let c = 0; c < b.numberOfChannels; c++) {
        const s = b.getChannelData(c);
        for (let i = 0; i < f; i++)
          s[a + i] = (s[a + i] * i + s[a + n + i] * (f - i)) / f;
      }
    }
    buffers[name] = b;
    if (name === "bell" && ringing) ring();
  }

  function wake() {
    if (muted) return;
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = 0;
      const limit = ctx.createDynamicsCompressor();
      out.connect(limit).connect(ctx.destination);
      // Walls take the street away, first of all its high tones.
      street = ctx.createBiquadFilter();
      street.type = "lowpass";
      street.frequency.value = 20000;
      muffle = ctx.createGain();
      street.connect(muffle).connect(out);
      // Those that a rider hears first come first.
      void (async () => {
        for (const name of Object.keys(takes) as Name[])
          await load(name).catch((e) => console.warn("Ses yüklenemedi", e));
      })();
      level();
    }
    if (ctx.state !== "running" && !document.hidden) void ctx.resume();
  }
  function level() {
    if (!ctx) return;
    out.gain.setTargetAtTime(muted || quiet ? 0 : 0.42, ctx.currentTime, 0.12);
  }

  /** An endless sound whose loudness, side and pitch follow the scene. */
  function voice(source: () => AudioBuffer | undefined, loop?: number) {
    let node: AudioBufferSourceNode | undefined,
      gain: GainNode,
      pan: StereoPannerNode;
    return (volume: number, side = 0, rate = 1) => {
      if (!ctx) return;
      if (!node) {
        const buffer = volume > 0.001 && source();
        if (!buffer) return;
        node = ctx.createBufferSource();
        node.buffer = buffer;
        node.loop = true;
        const start = loop ? LEAD : 0,
          length = loop ?? buffer.duration;
        node.loopStart = start;
        node.loopEnd = start + length;
        gain = ctx.createGain();
        gain.gain.value = 0;
        pan = ctx.createStereoPanner();
        node.connect(gain).connect(pan).connect(street);
        node.start(0, start + Math.random() * length);
      }
      const now = ctx.currentTime;
      gain.gain.setTargetAtTime(volume, now, 0.09);
      pan.pan.setTargetAtTime(side, now, 0.09);
      node.playbackRate.setTargetAtTime(rate, now, 0.09);
    };
  }
  const loop = (name: Name) =>
    voice(() => buffers[name], (takes[name] as Info).loop);

  /** A single call, step or ring. */
  function once(name: Name, volume: number, side = 0, rate = 1) {
    const buffer = buffers[name];
    if (!ctx || !buffer || volume < 0.004) return false;
    const cuts = (takes[name] as Info).cuts!;
    const [from, length] = cuts[Math.floor(Math.random() * cuts.length)];
    const node = ctx.createBufferSource(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner();
    node.buffer = buffer;
    node.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    gain.gain.value = volume;
    pan.pan.value = side;
    node.connect(gain).connect(pan).connect(street);
    node.start(0, from, length);
    return true;
  }

  /** The very first ring waits for its recording. */
  function ring() {
    ringing = !muted && !once("bell", 0.5);
  }

  /** The bicycle itself is drawn rather than recorded: two seconds of noise. */
  function draw(paint: (data: Float32Array, rate: number) => void) {
    let buffer: AudioBuffer | undefined;
    return () => {
      if (!buffer) {
        buffer = ctx!.createBuffer(1, ctx!.sampleRate * 2, ctx!.sampleRate);
        paint(buffer.getChannelData(0), ctx!.sampleRate);
      }
      return buffer;
    };
  }
  /** Low noise; `cut` is how much of the last sample stays. */
  const rubber = (cut: number, bump: (at: number) => number) =>
    draw((data) => {
      let low = 0;
      // Start settled, so that the end runs into the beginning.
      for (let i = -4000; i < data.length; i++) {
        low = low * cut + (Math.random() * 2 - 1) * (1 - cut);
        if (i >= 0) data[i] = low * bump(i / data.length);
      }
    });
  const bed = loop("cityDay"),
    crowd = loop("voices"),
    waves = loop("waves"),
    leaves = loop("leaves"),
    wind = loop("wind"),
    tram = loop("tramRoll"),
    engines = [0, 1, 2].map(() => ({
      motor: loop("engine"),
      tyre: loop("tyre"),
    }));
  const asphalt = voice(rubber(0.9, () => 1));
  // Forty stones in two seconds, each with its own knock.
  const knocks = Array.from({ length: 40 }, () => 0.35 + Math.random() * 0.65);
  const stones = voice(
    rubber(0.93, (at) => {
      const k = at * 40;
      return 0.16 + knocks[Math.floor(k)] * Math.exp(-(k % 1) * 5);
    }),
  );
  // The freewheel clicks while nobody pedals.
  const freewheel = voice(
    draw((data, rate) => {
      for (let k = 0; k < 60; k++) {
        const at = Math.floor(((k + 0.1) / 60) * data.length);
        for (let i = 0; i < rate * 0.004; i++)
          data[at + i] =
            Math.exp((-i / rate) * 1400) *
            Math.sin((i / rate) * 2 * Math.PI * 3400) *
            (k % 3 ? 0.8 : 1);
      }
    }),
  );

  const hiss = draw((data) => {
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  });
  // Purring: soft beats, 25 a second, while a cat sits still.
  const purr = voice(
    rubber(0.965, (at) => {
      const k = at * 50;
      return (
        2.4 * Math.exp(-(k % 1) * 4) * (0.75 + 0.25 * Math.sin(at * 6.283))
      );
    }),
  );
  // Two crickets, not quite in step.
  const crickets = voice(
    draw((data, rate) => {
      for (const [note, beat, shift] of [
        [4350, 3, 0],
        [4720, 2.5, 0.21],
      ])
        for (let i = 0; i < data.length; i++) {
          const t = i / rate,
            k = (((t + shift) * beat) % 1) / 0.42;
          if (k < 1)
            data[i] +=
              0.4 *
              Math.sin(t * note * 6.2832) *
              Math.sin(k * Math.PI) *
              Math.max(0, Math.sin(k * Math.PI * 8)) ** 2;
        }
    }),
  );
  let still = 0;
  /** A voice made of a buzz and two resonances that open and close: "mi-ya-uv". */
  function meow() {
    wake();
    if (!ctx || muted) return;
    const now = ctx.currentTime,
      long = 0.55 + Math.random() * 0.3,
      high = 560 + Math.random() * 160;
    const throat = ctx.createOscillator(),
      gain = ctx.createGain();
    throat.type = "sawtooth";
    throat.frequency.setValueAtTime(high * 0.82, now);
    throat.frequency.linearRampToValueAtTime(high * 1.18, now + long * 0.3);
    throat.frequency.linearRampToValueAtTime(high * 0.72, now + long);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.5, now + 0.07);
    gain.gain.setValueAtTime(0.5, now + long * 0.55);
    gain.gain.linearRampToValueAtTime(0, now + long);
    for (const [from, open, close, loud] of [
      [650, 1350, 700, 0.75],
      [2600, 2100, 1300, 0.4],
    ]) {
      const mouth = ctx.createBiquadFilter(),
        part = ctx.createGain();
      mouth.type = "bandpass";
      mouth.Q.value = 5;
      mouth.frequency.setValueAtTime(from, now);
      mouth.frequency.linearRampToValueAtTime(open, now + long * 0.4);
      mouth.frequency.linearRampToValueAtTime(close, now + long);
      part.gain.value = loud;
      throat.connect(mouth).connect(part).connect(gain);
    }
    gain.connect(out);
    throat.start(now);
    throat.stop(now + long + 0.05);
  }

  // What changes slowly is looked up four times a second.
  let look = 0,
    paved = true,
    shore = 0,
    trees = 0,
    cafe = 0,
    cafeSide = 0;
  let gullIn = 3,
    birdIn = 2,
    cutleryIn = 1,
    ferryIn = 25;
  const beats = new Map<number, number>();
  const waiting = new Map<object, number>();
  const stood = new Map<object, boolean>();
  let stride = 0;
  const ajar = new Map<object, number>();

  function around({ x, z }: Rider, side: (x: number, z: number) => number) {
    let nearest = Infinity;
    for (const r of city.roads)
      for (let i = 1; i < r.p.length; i++) {
        const d = near([x, z], r.p[i - 1], r.p[i]);
        if (d < nearest) {
          nearest = d;
          paved = r.surface !== "asphalt";
        }
      }
    const edge = city.shore.near;
    let water = Infinity;
    for (let i = 1; i < edge.length; i++)
      water = Math.min(water, near([x, z], edge[i - 1], edge[i]));
    shore = fade(water, 6, 95);
    trees = 0;
    for (const { p } of city.trees)
      trees += fade(Math.hypot(p[0] - x, p[1] - z), 2, 16) * 0.4;
    trees = clamp(trees);
    let table: P | undefined,
      away = Infinity;
    for (const { p } of city.terraces) {
      const d = Math.hypot(p[0] - x, p[1] - z);
      if (d < away) [table, away] = [p, d];
    }
    cafe = fade(away, 2, 20);
    cafeSide = table ? side(...table) : 0;
  }

  function tick(dt: number, rider: Rider) {
    if (!ctx || muted || quiet) return;
    const { x, z, angle } = rider,
      speed = Math.abs(rider.speed);
    // -1 is left of the rider, 1 right.
    const side = (u: number, w: number) => {
      const dx = u - x,
        dz = w - z,
        d = Math.hypot(dx, dz);
      return (
        ((dx * Math.cos(angle) + dz * Math.sin(angle)) / Math.max(d, 2.5)) * 0.8
      );
    };
    if ((look -= dt) < 0) {
      look = 0.25;
      around(rider, side);
    }

    const room = rider.room ?? 0,
      now = ctx.currentTime;
    street.frequency.setTargetAtTime(20000 * 0.03 ** room, now, 0.2);
    muffle.gain.setTargetAtTime(1 - 0.6 * room, now, 0.2);
    if (rider.radio || play) (play ??= radio(ctx, out))(rider.radio ?? 0);
    const late = !!rider.night;
    bed(late ? 0.045 : 0.16);
    crickets(late ? 0.012 + trees * 0.05 : 0);
    still = rider.cat && speed < 0.05 ? still + dt : 0;
    purr(still > 3 ? 0.35 : 0);
    waves(shore * 0.34);
    leaves(trees * 0.2);
    wind(clamp(speed / 11) ** 2 * 0.3);
    const roll = rider.cat || rider.foot ? 0 : clamp(speed / 7);
    asphalt(roll * (paved ? 0.12 : 0.34), 0, 0.6 + speed * 0.07);
    // A stone every twelve centimetres, slower than true at full speed.
    stones(paved ? Math.sqrt(roll) * 0.5 : 0, 0, clamp(speed / 5) * 1.5 + 0.2);
    freewheel(
      !rider.cat && !rider.foot && !rider.pedal && rider.speed > 0.6
        ? 0.035 + roll * 0.03
        : 0,
      0,
      0.25 + speed * 0.19,
    );

    if (rider.foot && (stride += speed * dt) > (speed > 2.4 ? 1.15 : 0.74)) {
      stride = 0;
      once("step-stone", speed > 2.4 ? 0.2 : 0.13, 0, 0.94);
    }

    // The three loudest cars.
    const cars = noises.cars
      .map((car) => ({ car, d: Math.hypot(car.x - x, car.z - z) }))
      .filter(({ d }) => d < 48)
      .sort((a, b) => a.d - b.d);
    engines.forEach(({ motor, tyre }, i) => {
      const it = cars[i];
      if (!it) {
        motor(0);
        tyre(0);
        return;
      }
      const { car, d } = it,
        at = side(car.x, car.z);
      motor(fade(d, 2, 36) * 0.3, at, 0.85 + car.speed * 0.07);
      tyre(
        fade(d, 2, 48) * clamp(car.speed / 9) * 0.45,
        at,
        0.75 + car.speed * 0.03,
      );
    });
    // Whoever is kept waiting by the bicycle loses patience.
    for (const { car, d } of cars) {
      const ahead =
        (x - car.x) * Math.sin(car.angle) + (z - car.z) * Math.cos(car.angle);
      const held = car.speed < 0.2 && d < 5 && ahead > d * 0.85;
      const time = held ? (waiting.get(car) ?? 0) + dt : 0;
      const honk =
        time > 3 && once("horn", 0.4 * fade(d, 3, 40), side(car.x, car.z));
      waiting.set(car, honk ? -4 - Math.random() * 4 : time);
    }

    let rumble = 0,
      from = 0,
      pace = 0;
    for (const t of noises.trams) {
      if (!t.on) continue;
      let d = Infinity,
        where = 0;
      for (const s of t.sections) {
        const e = Math.hypot(s.x - x, s.z - z);
        if (e < d) [d, where] = [e, side(s.x, s.z)];
      }
      // It rings as it leaves a stop.
      const stands = t.speed < 0.05;
      if (stood.get(t) && !stands) once("gong", 0.45 * fade(d, 4, 90), where);
      stood.set(t, stands);
      // Two notes before the doors move, and the air that moves them.
      const was = ajar.get(t) ?? t.doors;
      if (d < 30 && t.doors !== was && (was === 0 || was === 1)) {
        tackle("doors", fade(d, 3, 30));
        chime(was === 0 ? [784, 1047] : [1047, 784], 0.1 * fade(d, 3, 30));
      }
      ajar.set(t, t.doors);
      const loud = fade(d, 3, 75) * clamp(t.speed / 9);
      if (loud > rumble) [rumble, from, pace] = [loud, where, t.speed];
    }
    tram(rumble * 0.75, from, 0.7 + pace * 0.03);

    let company = 0;
    for (const { id, x: u, z: w, beat } of noises.people) {
      const d = Math.hypot(u - x, w - z);
      company += fade(d, 1, 10) * 0.3;
      if (beats.has(id) && beats.get(id) !== beat)
        once("step-stone", 0.16 * fade(d, 1, 10), side(u, w));
      beats.set(id, beat);
    }
    if (beats.size > 60) beats.clear();
    crowd(late ? 0 : clamp(company + cafe) * 0.16, cafeSide * cafe);

    if ((cutleryIn -= dt) < 0) {
      cutleryIn = 0.7 + Math.random() * 3;
      if (!late) once("cutlery", cafe * 0.2, cafeSide);
    }
    if ((gullIn -= dt) < 0) {
      gullIn = (3 + Math.random() * 10) * (late ? 4 : 1);
      once(
        "gull",
        (0.03 + shore * 0.2) * (0.5 + Math.random() * 0.5),
        Math.random() * 1.6 - 0.8,
      );
    }
    if ((birdIn -= dt) < 0) {
      birdIn = 1.5 + Math.random() * 6;
      if (!late) once("sparrow", trees * 0.09, Math.random() * 1.6 - 0.8);
    }
    if ((ferryIn -= dt) < 0) {
      const { x: u, z: w } = noises.ferry;
      const heard = once(
        "shiphorn",
        fade(Math.hypot(u - x, w - z), 20, 420) * 0.4,
        side(u, w),
      );
      ferryIn = heard ? 70 + Math.random() * 60 : 5;
    }
  }

  const button = document.getElementById("sound")!;
  function show() {
    button.classList.toggle("off", muted);
    button.title = (muted ? "Sesi aç" : "Sesi kapat") + " (N)";
    button.setAttribute("aria-label", muted ? "Sesi aç" : "Sesi kapat");
  }
  function toggle() {
    muted = !muted;
    localStorage.setItem("ses", muted ? "kapalı" : "açık");
    show();
    wake();
    level();
  }
  button.onclick = toggle;
  show();
  // Browsers allow sound only after the player has done something.
  for (const event of ["pointerup", "keydown"] as const)
    window.addEventListener(event, wake);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void ctx?.suspend();
    else if (ctx) wake();
  });

  function chime(notes: number[], volume: number) {
    if (!ctx || muted || quiet || volume < 0.002) return;
    notes.forEach((note, i) => {
      const from = ctx!.currentTime + i * 0.22,
        tone = ctx!.createOscillator(),
        gain = ctx!.createGain();
      tone.frequency.value = note;
      gain.gain.setValueAtTime(0, from);
      gain.gain.linearRampToValueAtTime(volume, from + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0005, from + 0.42);
      tone.connect(gain).connect(street);
      tone.start(from);
      tone.stop(from + 0.45);
    });
  }
  /** The watchman: a pea dances in his whistle, and the houses answer. */
  function whistle(volume: number, side: number, long: boolean) {
    if (!ctx || muted || quiet || volume < 0.002) return;
    const out = ctx.createGain(),
      pan = ctx.createStereoPanner(),
      echo = ctx.createDelay(1),
      back = ctx.createGain(),
      dull = ctx.createBiquadFilter();
    out.gain.value = volume;
    pan.pan.value = side;
    echo.delayTime.value = 0.23;
    back.gain.value = 0.32;
    dull.type = "lowpass";
    dull.frequency.value = 2600;
    out.connect(pan).connect(street);
    out.connect(echo).connect(dull).connect(back).connect(echo);
    back.connect(pan);
    let from = ctx.currentTime + 0.02;
    for (const length of long ? [0.85, 0.4] : [0.3, 0.3]) {
      const gain = ctx.createGain(),
        flutter = ctx.createGain(),
        pea = ctx.createOscillator(),
        deep = ctx.createGain(),
        bend = ctx.createGain(),
        breath = ctx.createBufferSource(),
        air = ctx.createBiquadFilter(),
        thin = ctx.createGain();
      gain.gain.setValueAtTime(0, from);
      gain.gain.linearRampToValueAtTime(0.5, from + 0.03);
      gain.gain.setValueAtTime(0.5, from + length - 0.06);
      gain.gain.linearRampToValueAtTime(0, from + length);
      flutter.gain.value = 0.6;
      pea.frequency.value = 34;
      deep.gain.value = 0.4;
      bend.gain.value = 95;
      pea.connect(deep).connect(flutter.gain);
      pea.connect(bend);
      const tones = [2780, 2960].map((note) => {
        const tone = ctx!.createOscillator();
        tone.frequency.setValueAtTime(note * 0.93, from);
        tone.frequency.linearRampToValueAtTime(note, from + 0.05);
        bend.connect(tone.frequency);
        tone.connect(flutter);
        return tone;
      });
      breath.buffer = hiss();
      breath.loop = true;
      air.type = "bandpass";
      air.frequency.value = 3000;
      air.Q.value = 2;
      thin.gain.value = 0.35;
      breath.connect(air).connect(thin).connect(flutter);
      flutter.connect(gain).connect(out);
      for (const node of [pea, breath, ...tones]) {
        node.start(from);
        node.stop(from + length + 0.02);
      }
      from += length + 0.16;
    }
    // The echo would hold on to its loop for ever.
    setTimeout(() => (pan.disconnect(), back.disconnect()), 5000);
  }
  /** Water and fish: short bursts of noise through one resonance. */
  function tackle(
    kind: "plop" | "splash" | "slap" | "munch" | "doors",
    volume = 1,
  ) {
    if (!ctx || muted || quiet) return;
    const [from, to, length, loud, sharp] = {
      plop: [900, 260, 0.13, 0.5, 5],
      splash: [2600, 700, 0.5, 0.3, 0.8],
      slap: [1500, 380, 0.09, 0.55, 1.6],
      doors: [3400, 1500, 0.8, 0.12, 0.7],
      munch: [2300, 1200, 0.07, 0.22, 2.4],
    }[kind];
    const now = ctx.currentTime,
      node = ctx.createBufferSource(),
      tone = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    node.buffer = hiss();
    tone.type = "bandpass";
    tone.Q.value = sharp;
    tone.frequency.setValueAtTime(from * (0.9 + Math.random() * 0.2), now);
    tone.frequency.exponentialRampToValueAtTime(to, now + length);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(loud * volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + length);
    node.connect(tone).connect(gain).connect(street);
    node.start(now, Math.random(), length + 0.05);
  }

  return {
    tick,
    toggle,
    meow,
    tackle,
    whistle,
    bell() {
      wake();
      ring();
    },
    /** The map and the dialogs stop the street, and its noise with it. */
    hush(on: boolean) {
      if (on === quiet) return;
      quiet = on;
      level();
    },
  };
}
