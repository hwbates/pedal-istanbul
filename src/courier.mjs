// Only the next stop counts. The final transition clears the active order
// before the next physics tick so waiting in the zone cannot duplicate points.
export function arrive(state, x, z) {
  const { job, index } = state;
  if (!job) return false;
  const [a, b] = job.path[job.stops[index]];
  if (Math.hypot(a - x, b - z) > 6) return false;
  if (++state.index === job.stops.length) {
    state.earnedBonus = state.elapsed <= job.seconds ? job.bonus : 0;
    state.score += job.points + state.earnedBonus;
    state.job = null;
  }
  return true;
}
