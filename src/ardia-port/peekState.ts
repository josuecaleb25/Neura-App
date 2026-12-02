/** Edge-arm state ported from Ardia's components/window/dockMotion.ts. */
export type EdgeSource = "strip" | "native";
export type EdgeArm = { armed: boolean; strip: boolean; native: boolean };

export const EDGE_ARMED: EdgeArm = { armed: true, strip: false, native: false };
export const EDGE_DISARMED: EdgeArm = { armed: false, strip: false, native: false };

export function edgeSeen(arm: EdgeArm, source: EdgeSource, over: boolean): EdgeArm {
  const next = { ...arm, [source]: over };
  return next.strip || next.native ? next : { ...next, armed: true };
}

export function edgeClosed(arm: EdgeArm): EdgeArm {
  return { ...arm, armed: !arm.strip && !arm.native };
}

export const revealAfterFocus = (waiting: boolean, stripOver: boolean, nativeOver: boolean) =>
  waiting && (stripOver || nativeOver);

export const canShowPeek = (enabled: boolean, sidebarOpen: boolean) => enabled && !sidebarOpen;

export const peekMustStayOpen = (held: boolean, pointerHold: boolean, edgeOver: boolean, stripOver: boolean) =>
  held || pointerHold || edgeOver || stripOver;
