import { CARD_INSET, EDGE_STRIP, PEEK_HOLD_SLACK, PEEK_OVERRUN, RESIZE_HANDLE_WIDTH, SIDEBAR_DEFAULT_WIDTH, SIDEBAR_HEADER_HEIGHT, SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH, SIDEBAR_TOGGLE_CENTER_X, SIDEBAR_TOGGLE_CENTER_Y, SIDEBAR_TOGGLE_PLATE, WINDOW_MIN_WIDTH, WINDOW_RADIUS } from "./tokens";

export type Rect = { x: number; y: number; width: number; height: number };
export type PeekRect = Rect & { radius: number };
export type Frame = { inset: number; radius: number; splitGap: number; dockGap: number; peek: { left: number; top: number; bottom: number; radius: number } };
export type ChromeLayout = { card: Rect; sidebar: Rect | null; peek: PeekRect | null; resize: Rect | null };

export function sidebarWidthLimit(windowWidth: number) {
  const pageRoom = WINDOW_MIN_WIDTH - SIDEBAR_DEFAULT_WIDTH;
  return Math.min(Math.max(Math.floor(windowWidth - pageRoom), SIDEBAR_MIN_WIDTH), SIDEBAR_MAX_WIDTH);
}

export function pageFrame(inset = CARD_INSET): Frame {
  const visible = Math.max(inset, 0);
  const settled = Math.min(visible / CARD_INSET, 1);
  const corner = Math.max(WINDOW_RADIUS + (WINDOW_RADIUS - WINDOW_RADIUS) * settled - visible, 2);
  const gap = Math.max(visible, 1);
  return { inset: visible, radius: visible === 0 ? 0 : corner, splitGap: Math.max(visible, 2), dockGap: Math.max(visible - CARD_INSET, 0), peek: { left: gap, top: gap, bottom: gap, radius: Math.max(corner + visible - gap, 0) } };
}

export function chromeLayout(width: number, height: number, sidebarWidth: number, dock: number, peek: number, inset = CARD_INSET): ChromeLayout {
  const w = Math.max(width, 1), h = Math.max(height, 1), frame = pageFrame(inset);
  const d = Math.min(Math.max(dock, 0), 1), p = Math.min(Math.max(peek, 0), 1);
  const left = frame.inset + (sidebarWidth + frame.dockGap - frame.inset) * d;
  const card = { x: left, y: frame.inset, width: Math.max(w - frame.inset - left, 0), height: Math.max(h - 2 * frame.inset, 0) };
  const sidebar = d > 0 ? { x: -(1 - d) * sidebarWidth, y: 0, width: sidebarWidth, height: h } : null;
  const peekRect = d < 1 && p > 0 ? { x: frame.peek.left - (1 - p) * (sidebarWidth + PEEK_OVERRUN), y: frame.peek.top, width: sidebarWidth, height: Math.max(h - frame.peek.top - frame.peek.bottom, 0), radius: frame.peek.radius } : null;
  const resize = sidebar && d >= 1 ? { x: sidebar.x + sidebar.width - RESIZE_HANDLE_WIDTH / 2, y: SIDEBAR_HEADER_HEIGHT, width: RESIZE_HANDLE_WIDTH, height: Math.max(h - SIDEBAR_HEADER_HEIGHT, 0) } : null;
  return { card, sidebar, peek: peekRect, resize };
}

export const edgeWatchWidth = (holdWidth: number, holding: boolean, inset = CARD_INSET) => holding ? holdWidth : inset < EDGE_STRIP ? EDGE_STRIP : 0;
export const peekHoldWidth = (sidebarWidth: number, peekLeft: number) => peekLeft + sidebarWidth + PEEK_HOLD_SLACK;

/** Keep the single toggle on the visible content surface, outside both sidebar layers. */
export function sidebarTogglePosition(card: Rect, peek: Rect | null) {
  const contentLeadingEdge = Math.max(card.x, peek ? peek.x + peek.width : card.x);
  return {
    left: contentLeadingEdge + SIDEBAR_TOGGLE_CENTER_X - CARD_INSET - SIDEBAR_TOGGLE_PLATE / 2,
    top: Math.max(card.y, SIDEBAR_TOGGLE_CENTER_Y - SIDEBAR_TOGGLE_PLATE / 2),
  };
}
