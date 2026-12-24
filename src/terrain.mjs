// Same diagonal as THREE.PlaneGeometry, from southwest to northeast.
export function heightAt(t, x, z) {
  const u = Math.max(0, Math.min(t.nx - 1, (x - t.x0) / t.step));
  const v = Math.max(0, Math.min(t.nz - 1, (z - t.z0) / t.step));
  const i = Math.min(t.nx - 2, Math.floor(u)),
    j = Math.min(t.nz - 2, Math.floor(v));
  const a = u - i,
    b = v - j,
    k = i + j * t.nx,
    h = t.heights;
  return a + b <= 1
    ? h[k] * (1 - a - b) + h[k + 1] * a + h[k + t.nx] * b
    : h[k + t.nx + 1] * (a + b - 1) +
        h[k + 1] * (1 - b) +
        h[k + t.nx] * (1 - a);
}
export function grade(t, x, z, angle) {
  const dx = Math.sin(angle) * 3,
    dz = -Math.cos(angle) * 3;
  return (heightAt(t, x + dx, z + dz) - heightAt(t, x - dx, z - dz)) / 6;
}
export function advance(v, slope, pedal, brake, dt) {
  if (brake) return -2 + (v + 2) * Math.exp(-3 * dt);
  if (!pedal && Math.abs(v) < 0.04) return 0;
  const gravity = (9.81 * slope) / Math.hypot(1, slope);
  const drag = pedal ? 0.48 : 0.24;
  const target = pedal
    ? Math.max(1.35, 8 - gravity / drag)
    : (-gravity - Math.sign(v) * 0.3) / drag;
  const next = target + (v - target) * Math.exp(-drag * dt);
  return !pedal && next * v < 0 ? 0 : Math.min(16, next);
}
// Split triangles on each grid boundary before lifting them. This keeps
// long kerbs and long, narrow road triangles coincident with the ground.
export function drape(t, source, out) {
  const step = t.step;
  const axis = [(p) => p[0], (p) => p[2], (p) => p[0] + p[2]];
  function split(poly, dim) {
    if (dim === 3) {
      for (const p of poly) p[1] += heightAt(t, p[0], p[2]);
      for (let j = 2; j < poly.length; j++)
        for (const p of [poly[0], poly[j - 1], poly[j]]) {
          out.xyz.push(p[0], p[1], p[2]);
          out.uv.push(p[3], p[4]);
          out.rgb.push(p[5], p[6], p[7]);
        }
      return;
    }
    const val = axis[dim],
      coords = poly.map(val);
    const lo = Math.min(...coords),
      hi = Math.max(...coords);
    const cut = step * Math.floor((lo + hi) / (2 * step) + 0.5);
    const threshold =
      cut <= lo + 1e-7 ? cut + step : cut >= hi - 1e-7 ? cut - step : cut;
    if (threshold <= lo + 1e-7 || threshold >= hi - 1e-7) {
      split(poly, dim + 1);
      return;
    }
    const left = [],
      right = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        u = val(a) - threshold,
        v = val(b) - threshold;
      if (u <= 0) left.push(a);
      if (u >= 0) right.push(a.slice());
      if (u * v < 0) {
        const f = u / (u - v),
          mid = a.map((n, j) => n + (b[j] - n) * f);
        left.push(mid);
        right.push(mid.slice());
      }
    }
    split(left, dim);
    split(right, dim);
  }
  for (let i = 0; i < source.xyz.length; i += 9) {
    const p = [];
    for (let k = i; k < i + 9; k += 3)
      p.push([
        ...source.xyz.slice(k, k + 3),
        ...source.uv.slice((k / 3) * 2, (k / 3) * 2 + 2),
        ...source.rgb.slice(k, k + 3),
      ]);
    split(p, 0);
  }
  return out;
}
