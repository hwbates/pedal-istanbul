export function walker(route, time) {
  const [[x, z], [u, v]] = route.p,
    dx = u - x,
    dz = v - z;
  const length = Math.hypot(dx, dz),
    duration = length / route.speed;
  const rest = 1.4 + route.phase * 3,
    period = duration + rest;
  const clock = (time + route.phase * duration) % (2 * period);
  const back = clock >= period,
    t = clock % period,
    walk = Math.min(duration, t);
  const f = back ? 1 - walk / duration : walk / duration;
  const turn = Math.min(1, Math.max(0, (t - duration - rest + 0.82) / 0.82));
  const angle =
    Math.atan2(dx, dz) +
    Math.PI * (Number(back) + turn * turn * (3 - 2 * turn));
  return {
    x: x + dx * f,
    z: z + dz * f,
    angle,
    stride: walk * route.speed * 5.2,
    weight: Math.min(1, walk * 5, (duration - walk) * 5),
  };
}
/**
 * Moves the offset `step` of a walker out of the way of a bicycle: people look
 * about a second ahead and keep clear of the line it is going to take.
 */
export function sidestep(step, walker, rider, dt) {
  const x = walker.x + step[0],
    z = walker.z + step[1];
  const fx = Math.sin(rider.heading),
    fz = -Math.cos(rider.heading);
  const dx = x - rider.x,
    dz = z - rider.z;
  const ahead = Math.max(1, rider.speed * 1.3 + 1);
  const along = dx * fx + dz * fz;
  const near = Math.max(0, Math.min(ahead, along));
  const ax = dx - fx * near,
    az = dz - fz * near,
    gap = Math.hypot(ax, az);
  let wantX = 0,
    wantZ = 0;
  if (rider.speed > 0.4 && along > -0.8 && gap < 1.15) {
    // Straight in the way: leave to the right of the bicycle.
    const ux = gap > 0.05 ? ax / gap : -fz,
      uz = gap > 0.05 ? az / gap : fx;
    wantX = step[0] + ux * (1.15 - gap);
    wantZ = step[1] + uz * (1.15 - gap);
    const far = Math.hypot(wantX, wantZ);
    if (far > 1.2) {
      wantX *= 1.2 / far;
      wantZ *= 1.2 / far;
    }
  } else if (gap < 1.7 && along > -1.5 && along < ahead + 1) return;
  const mx = wantX - step[0],
    mz = wantZ - step[1],
    m = Math.hypot(mx, mz);
  if (!m) return;
  const pace = Math.min(1, ((wantX || wantZ ? 2.4 : 0.7) * dt) / m);
  step[0] += mx * pace;
  step[1] += mz * pace;
}
export function track(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(
      lengths[i - 1] +
        Math.hypot(
          points[i][0] - points[i - 1][0],
          points[i][1] - points[i - 1][1],
        ),
    );
  const length = lengths[lengths.length - 1];
  function at(d) {
    let a = 0,
      b = points.length - 1;
    while (b - a > 1) {
      const i = (a + b) >> 1;
      if (lengths[i] < d) a = i;
      else b = i;
    }
    const f = Math.min(
      1,
      Math.max(0, (d - lengths[a]) / (lengths[b] - lengths[a] || 1)),
    );
    return [
      points[a][0] + f * (points[b][0] - points[a][0]),
      points[a][1] + f * (points[b][1] - points[a][1]),
    ];
  }
  return {
    length,
    sample(d) {
      const [x, z] = at(d),
        a = at(d - 1.6),
        b = at(d + 1.6);
      return { x, z, angle: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    },
  };
}
export function inCar(car, x, z) {
  const dx = x - car.x,
    dz = z - car.z,
    s = Math.sin(car.angle),
    c = Math.cos(car.angle);
  return Math.abs(dx * c - dz * s) < 1.24 && Math.abs(dx * s + dz * c) < 2.65;
}
/**
 * Whether a step of the bicycle runs into a car. The front wheel reaches a
 * metre ahead of the rider. Whoever is too close may always back out.
 */
export function blocks(car, from, to, heading) {
  const s = Math.sin(car.angle),
    c = Math.cos(car.angle);
  const depth = ([x, z], reach) => {
    const dx = x + Math.sin(heading) * reach - car.x,
      dz = z - Math.cos(heading) * reach - car.z;
    return Math.min(
      1.24 - Math.abs(dx * c - dz * s),
      2.65 - Math.abs(dx * s + dz * c),
    );
  };
  return [0, 1].some((reach) => {
    const now = depth(to, reach);
    return now > 0 && now > depth(from, reach);
  });
}
export function drive(route) {
  const path = track(route.p);
  const cars = route.vehicles.map(({ style, phase }) => ({
    style,
    phase,
    d: 0,
    speed: 0,
    x: 0,
    z: 0,
    angle: 0,
  }));
  function place(car, d) {
    car.d = d;
    Object.assign(car, path.sample(d));
  }
  function reset(x, z) {
    for (const car of cars) {
      car.speed = route.speed;
      place(car, car.phase * path.length);
      if (Math.hypot(car.x - x, car.z - z) < 6)
        place(car, Math.max(0, car.d - 10));
      if (inCar(car, x, z)) place(car, car.d + 17);
    }
  }
  function tick(dt, x, z, pets, aboard = false) {
    for (const car of cars) {
      const remaining = path.length - car.d;
      if (remaining < 0.02) {
        car.speed = 0;
        const start = path.sample(0);
        if (
          !aboard &&
          Math.hypot(x - car.x, z - car.z) > 55 &&
          Math.hypot(x - start.x, z - start.z) > 55 &&
          !cars.some((o) => o.d < 14)
        )
          place(car, 0);
        continue;
      }
      let gap = remaining;
      const s = Math.sin(car.angle),
        c = Math.cos(car.angle);
      function avoid(u, v, buffer) {
        const dx = u - car.x,
          dz = v - car.z,
          along = dx * s + dz * c;
        if (along > 0 && Math.abs(dx * c - dz * s) < 1.37)
          gap = Math.min(gap, Math.max(0, along - buffer));
      }
      if (!aboard) avoid(x, z, 3.65);
      for (const pet of pets) avoid(pet.x, pet.z, 3.4);
      for (const o of cars)
        if (o.d > car.d) gap = Math.min(gap, Math.max(0, o.d - car.d - 6));
      const speed = Math.min(route.speed, Math.sqrt(6 * gap));
      car.speed = Math.min(speed, car.speed + dt * 2.7);
      place(car, car.d + Math.min(gap, dt * car.speed));
    }
  }
  return { cars, reset, tick };
}
