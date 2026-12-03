// Ardia's SPLIT_PREVIEW / GHOST_TILE_MORPH use response 0.1, damping ratio 1 and mass 1.
// This is the exact critically damped step for that spring, independent of frame rate.
const omega = 2 * Math.PI / .1;

export type SpringAxis = { value: number; velocity: number };

export function stepSpring(axis: SpringAxis, target: number, seconds: number, displacementThreshold = .001, speedThreshold = .001): boolean {
  const offset = axis.value - target;
  const decay = Math.exp(-omega * seconds);
  const carry = axis.velocity + omega * offset;
  axis.value = target + (offset + carry * seconds) * decay;
  axis.velocity = (axis.velocity - omega * carry * seconds) * decay;
  if (Math.abs(axis.value - target) < displacementThreshold && Math.abs(axis.velocity) < speedThreshold) {
    axis.value = target;
    axis.velocity = 0;
    return true;
  }
  return false;
}
