/**
 * How a pigeon gets away and comes back: up along the street, round above the
 * roofs, and down again once the street is quiet.
 * `home` is {x, z, y, along, roof}; `bird` {x, y, z, vx, vy, vz, stage, time}.
 */
export function takeOff(bird, away, spread) {
  bird.stage = "up";
  bird.time = 0;
  bird.dir = away;
  bird.spread = spread;
  bird.vx = Math.sin(away) * 1.5;
  bird.vz = Math.cos(away) * 1.5;
  bird.vy = 2.6;
}
export function wing(bird, home, spot, dt, quiet) {
  const { spread } = bird;
  bird.time += dt;
  const s = Math.sin(bird.dir),
    c = Math.cos(bird.dir);
  let goal,
    speed = 8.5,
    grip = 2.4;
  if (bird.stage === "up") {
    goal = [
      home.x + s * (14 + spread * 3) + c * spread,
      home.roof + 3,
      home.z + c * (14 + spread * 3) - s * spread,
    ];
    speed = 6.2;
    grip = 3.2;
    if (bird.y > home.roof + 1.5) bird.stage = "round";
  } else if (bird.stage === "round") {
    const a = bird.time * 0.62 + spread * 0.24 + bird.dir,
      r = 11 + spread;
    goal = [
      home.x + Math.sin(a) * r,
      home.roof + 4.5 + Math.sin(a * 1.7 + spread) * 1.4,
      home.z + Math.cos(a) * r,
    ];
    if (quiet && bird.time > 9 + spread) bird.stage = "down";
  } else {
    // First over the street, then down along it to the old place.
    const dx = spot.x - bird.x,
      dz = spot.z - bird.z;
    const flat = Math.hypot(dx, dz),
      up = bird.y - spot.y;
    if (bird.stage === "down") {
      goal = [spot.x + s * 13, home.roof + 1, spot.z + c * 13];
      if (Math.hypot(goal[0] - bird.x, goal[2] - bird.z) < 2.5)
        bird.stage = "land";
    } else {
      goal = [spot.x, spot.y + 0.1, spot.z];
      speed = Math.min(7, 0.7 + Math.hypot(flat, up) * 0.75);
      grip = 5;
      if (flat < 0.25 && up < 0.3) {
        Object.assign(bird, { ...spot, vx: 0, vy: 0, vz: 0 });
        bird.stage = "ground";
        bird.time = 0;
        return bird;
      }
    }
  }
  const d = [goal[0] - bird.x, goal[1] - bird.y, goal[2] - bird.z],
    l = Math.hypot(...d) || 1,
    k = 1 - Math.exp(-grip * dt);
  bird.vx += ((d[0] / l) * speed - bird.vx) * k;
  bird.vy += ((d[1] / l) * speed - bird.vy) * k;
  bird.vz += ((d[2] / l) * speed - bird.vz) * k;
  bird.x += bird.vx * dt;
  bird.y = Math.max(spot.y, bird.y + bird.vy * dt);
  bird.z += bird.vz * dt;
  return bird;
}
