/**
 * An old radio: somebody plays the oud, slowly and never twice the same, in a
 * scale that falls like hicaz. Everything is made here, nothing is recorded.
 */
export function radio(ctx: AudioContext, out: AudioNode) {
  const gain = ctx.createGain(),
    low = ctx.createBiquadFilter(),
    high = ctx.createBiquadFilter();
  gain.gain.value = 0;
  // A small loudspeaker in a wooden box.
  low.type = "highpass";
  low.frequency.value = 330;
  high.type = "lowpass";
  high.frequency.value = 2700;
  low.connect(high).connect(gain).connect(out);

  const hiss = ctx.createBufferSource(),
    crackle = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
    data = crackle.getChannelData(0);
  for (let i = 0; i < data.length; i++)
    data[i] =
      (Math.random() - 0.5) * 0.03 +
      (Math.random() < 0.00012 ? Math.random() - 0.5 : 0);
  hiss.buffer = crackle;
  hiss.loop = true;
  hiss.connect(low);
  hiss.start();

  // Half steps above the d on which it comes to rest.
  const scale = [-5, -3, -2, 0, 1, 4, 5, 7, 8, 10, 12],
    home = 3;
  let step = home + 4,
    left = 0,
    next = 0;
  function pluck(at: number, half: number, loud: number, long: number) {
    for (const [ratio, detune, share] of [
      [1, -3, 0.5],
      [1, 4, 0.5],
      [2, 0, 0.12],
    ]) {
      const string = ctx.createOscillator(),
        env = ctx.createGain();
      string.type = "sawtooth";
      string.frequency.value = 146.83 * 2 ** (half / 12) * ratio;
      string.detune.value = detune;
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(loud * share, at + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0008, at + long);
      string.connect(env).connect(low);
      string.start(at);
      string.stop(at + long + 0.02);
    }
  }
  function phrase() {
    if (left <= 0) {
      left = 5 + Math.floor(Math.random() * 7);
      step = home + 1 + Math.floor(Math.random() * 6);
    }
    left--;
    const last = left === 0;
    if (last) step = Math.random() < 0.7 ? home : home + 4;
    const beat = [0.24, 0.24, 0.48, 0.72][Math.floor(Math.random() * 4)];
    if (last) {
      // The long tone is held by plucking it over and over.
      for (let k = 0; k < 9; k++)
        pluck(next + k * 0.115, scale[step], 0.32 * (1 - k * 0.07), 0.5);
      pluck(next + 1.05, scale[step] - 12, 0.3, 1.8);
      next += 2.6 + Math.random() * 1.2;
      return;
    }
    pluck(next, scale[step], 0.3 + Math.random() * 0.12, 0.9);
    next += beat;
    step += Math.random() < 0.62 ? -1 : Math.random() < 0.7 ? 1 : 2;
    step = Math.min(scale.length - 1, Math.max(1, step));
  }
  return (volume: number) => {
    const now = ctx.currentTime;
    gain.gain.setTargetAtTime(volume, now, 0.15);
    if (volume < 0.002) return;
    if (next < now) next = now + 0.1;
    while (next < now + 0.6) phrase();
  };
}
