export type RevealOrigin = { x: number; y: number };
export type RevealRect = { left: number; top: number; width: number; height: number };

export const THEME_REVEAL_MS = 520;
export const THEME_REVEAL_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

export function revealRadius(width: number, height: number, origin: RevealOrigin): number {
  return Math.ceil(Math.max(
    Math.hypot(origin.x, origin.y),
    Math.hypot(width - origin.x, origin.y),
    Math.hypot(origin.x, height - origin.y),
    Math.hypot(width - origin.x, height - origin.y),
  ));
}

export function clampRevealOrigin(origin: RevealOrigin, width: number, height: number): RevealOrigin {
  return {
    x: Math.min(Math.max(origin.x, 0), Math.max(width, 0)),
    y: Math.min(Math.max(origin.y, 0), Math.max(height, 0)),
  };
}

export function revealOriginAtCenter(rect: RevealRect): RevealOrigin {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export function revealOriginFromPress(event: { detail: number; clientX: number; clientY: number }, rect: RevealRect): RevealOrigin {
  return event.detail === 0 ? revealOriginAtCenter(rect) : { x: event.clientX, y: event.clientY };
}

export function circularRevealKeyframes(origin: RevealOrigin, radius: number): Keyframe[] {
  return [
    { clipPath: `circle(0px at ${origin.x}px ${origin.y}px)` },
    { clipPath: `circle(${radius}px at ${origin.x}px ${origin.y}px)` },
  ];
}
