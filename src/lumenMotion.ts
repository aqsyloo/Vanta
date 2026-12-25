// Sample a critically damped response in milliseconds. Start the new trajectory
// at the live position and velocity, including when the pointer reverses.
export type Travel = { x: number; v: number };
export const rest = (x: number): Travel => ({x, v:0});

export function damp(from: Travel, goal: number, elapsed: number, settle: number): Travel {
  if (settle <= 0 || elapsed >= settle) return rest(goal);
  if (elapsed <= 0) return from;
  const w = 8.6 / settle;
  const gap = from.x - goal, momentum = from.v + gap * w;
  const decay = Math.exp(-w * elapsed);
  return {x: goal + (gap + momentum * elapsed) * decay,
          v: (from.v - momentum * w * elapsed) * decay};
}

export type Lens = {left: Travel; width: Travel};
export function tabLens(from: Lens, left: number, width: number, elapsed: number, duration: number) {
  // Animate only the highlight. Text and the address editor stay at native scale.
  const x = damp(from.left, left, elapsed, duration);
  const size = damp(from.width, width, elapsed, duration);
  return {left:x, width:size};
}

export function proximity(distance: number) {
  const d = Math.min(1, Math.abs(distance)/100);
  return .5 + .5*Math.cos(Math.PI*d);
}
