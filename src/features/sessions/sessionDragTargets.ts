import type { SplitGroup } from "../navigation/useSplitWorkspace";

export type DragSide = "left" | "right";
export type DragRect = { x: number; y: number; width: number; height: number };
export type SessionDragTarget = { kind: "row" | "pane"; sessionId: string; side: DragSide; rect: DragRect };

const within = (value: number, min: number, max: number) => value >= min && value <= max;
const relative = (rect: DOMRect, root: DOMRect): DragRect => ({ x: rect.left - root.left, y: rect.top - root.top, width: rect.width, height: rect.height });

// Ardia's row target occupies the middle half of a row; the horizontal half selects the side.
export function sessionDragTarget(root: HTMLElement, x: number, y: number, sourceId: string, available: ReadonlySet<string>, groups: readonly SplitGroup[], activeSessionId: string | null, activeGroupId: string | null, held: SessionDragTarget | null): SessionDragTarget | null {
  const elements = document.elementsFromPoint(x, y);
  const top = elements[0];
  if (!top || !root.contains(top)) return null;
  const rootRect = root.getBoundingClientRect();
  const row = elements.map((element) => element.closest<HTMLElement>(".neura-session-row, .neura-split-sidebar-slot")).find((element) => element && root.contains(element) && element.closest(".ardia-sidebar")?.getAttribute("aria-hidden") !== "true");
  if (row) {
    const sessionId = row.dataset.sessionId;
    if (!sessionId || sessionId === sourceId || !available.has(sessionId) || groups.some((group) => group.sessions.includes(sessionId))) return null;
    const rect = row.getBoundingClientRect();
    if (!within(x, rect.left, rect.right) || !within(y, rect.top + rect.height * .25, rect.top + rect.height * .75)) return null;
    return { kind: "row", sessionId, side: x < rect.left + rect.width / 2 ? "left" : "right", rect: relative(rect, rootRect) };
  }
  if (top.closest(".ardia-sidebar")) return null;
  if (activeGroupId || !activeSessionId || activeSessionId === sourceId || !available.has(activeSessionId) || groups.some((group) => group.sessions.includes(activeSessionId))) return null;
  const pane = elements.map((element) => element.closest<HTMLElement>(".neura-single-workspace > .neura-workspace-pane")).find((element) => element && root.contains(element) && !element.inert);
  if (!pane) return null;
  const rect = pane.getBoundingClientRect();
  if (!within(x, rect.left, rect.right) || !within(y, rect.top, rect.bottom)) return null;
  const band = Math.min(180, Math.max(48, rect.width * .25), rect.width / 2);
  const previous = held?.kind === "pane" && held.sessionId === activeSessionId ? held.side : null;
  const left = (x - rect.left - (previous === "left" ? 16 : 0)) / band;
  const right = (rect.right - x - (previous === "right" ? 16 : 0)) / band;
  const side = left <= 1 && left <= right ? "left" : right <= 1 ? "right" : null;
  return side ? { kind: "pane", sessionId: activeSessionId, side, rect: relative(rect, rootRect) } : null;
}

export function sidebarPreviewSlot(row: DragRect, side: DragSide): DragRect {
  const gap = 4;
  const inset = 3;
  const width = Math.max(0, (row.width - inset * 2 - gap) / 2);
  return { x: row.x + inset + (side === "right" ? width + gap : 0), y: row.y + inset, width, height: Math.max(0, row.height - inset * 2) };
}

// Ardia's pane preview is inset 6px and occupies one lateral half of the target pane.
export function panePreviewRect(pane: DragRect, side: DragSide): DragRect {
  const inset = 6;
  const width = Math.max(0, pane.width / 2 - inset * 1.5);
  return { x: side === "left" ? pane.x + inset : pane.x + pane.width - inset - width, y: pane.y + inset, width, height: Math.max(0, pane.height - inset * 2) };
}
