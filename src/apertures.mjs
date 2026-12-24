import earcut from "earcut";

// Facade coordinates are distance along the edge and height above entry datum.
export function opening(left, right, bottom, spring, rise = 0) {
  const ring = [
    [left, bottom],
    [right, bottom],
    [right, spring],
  ];
  if (rise > 0)
    for (let j = 1; j < 16; j++) {
      const a = (Math.PI * j) / 16;
      ring.push([
        (left + right) / 2 + (right - left) * 0.5 * Math.cos(a),
        spring + rise * Math.sin(a),
      ]);
    }
  ring.push([left, spring]);
  return ring;
}
export function cutWall(left, right, base, top, holes) {
  const vertices = [
    [left, base],
    [right, base],
    [right, top],
    [left, top],
  ];
  const offsets = [];
  for (const hole of holes) {
    offsets.push(vertices.length);
    vertices.push(...hole);
  }
  return { vertices, indices: earcut(vertices.flat(), offsets) };
}

// Clip every other edge to the opening span. A deep shop window must not
// reach through a return wall on triangular or concave building footprints.
export function availableDepth(p, i, left, right, wanted) {
  const [x, z] = p[i],
    [u, v] = p[(i + 1) % p.length],
    len = Math.hypot(u - x, v - z);
  if (!len) return 0;
  const dx = (u - x) / len,
    dz = (v - z) / len;
  const local = ([a, b]) => [
    (a - x) * dx + (b - z) * dz,
    (a - x) * dz - (b - z) * dx,
  ];
  let depth = wanted;
  for (let j = 0; j < p.length; j++) {
    if (j === i) continue;
    const [a, b] = local(p[j]),
      [c, d] = local(p[(j + 1) % p.length]);
    if (Math.max(a, c) < left || Math.min(a, c) > right || Math.max(b, d) <= 0)
      continue;
    const t = (s) => Math.max(0, Math.min(1, (s - a) / (c - a)));
    const lo = a === c ? b : b + t(left) * (d - b),
      hi = a === c ? d : b + t(right) * (d - b);
    if (Math.max(lo, hi) > 0) depth = Math.min(depth, 0.78 * Math.min(lo, hi));
  }
  return Math.max(0, depth);
}
