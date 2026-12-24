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
  function tick(dt, x, z, pets) {
    for (const car of cars) {
      const remaining = path.length - car.d;
      if (remaining < 0.02) {
        car.speed = 0;
        const start = path.sample(0);
        if (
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
      avoid(x, z, 3.65);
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
