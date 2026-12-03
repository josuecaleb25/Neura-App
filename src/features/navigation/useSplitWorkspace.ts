import { useState } from "react";
import { categoryById, type CategoryId, type SubcategoryId } from "../catalog/categoryCatalog";
import { selectableSubcategories } from "../models/integratedModels";
import type { IdentificationSession } from "../sessions/sessionTypes";
import type { ViewEntry } from "./useViewNavigation";

type History = { entries: ViewEntry[]; index: number };
export type SplitGroup = { id: string; panes: [string, string]; sessions: [string | null, string | null]; ratio: number; anchorSessionId?: string };
type State = { histories: Record<string, History>; groups: SplitGroup[]; activeGroupId: string | null; activePaneId: string };
const home: ViewEntry = { kind: "home" };
const empty = (): History => ({ entries: [home], index: 0 });
const initial = (): State => ({ histories: { main: empty() }, groups: [], activeGroupId: null, activePaneId: "main" });
const viewOf = (history: History): ViewEntry => history.entries[history.index] ?? home;
const same = (a: ViewEntry, b: ViewEntry) => a.kind === b.kind && (a.kind === "category" && b.kind === "category" ? a.categoryId === b.categoryId : a.kind === "session" && b.kind === "session" ? a.sessionId === b.sessionId : true);
const push = (history: History, view: ViewEntry): History => {
  if (same(viewOf(history), view)) return history.index === history.entries.length - 1 ? history : { entries: history.entries.slice(0, history.index + 1), index: history.index };
  const entries = [...history.entries.slice(0, history.index + 1), view];
  return { entries, index: entries.length - 1 };
};

export function useSplitWorkspace(sessions: readonly IdentificationSession[]) {
  const [state, setState] = useState<State>(initial);
  const available = (entry: ViewEntry) => entry.kind !== "session" || sessions.some((session) => session.id === entry.sessionId && !session.archived);
  const seek = (history: History, direction: -1 | 1) => {
    for (let i = history.index + direction; i >= 0 && i < history.entries.length; i += direction) if (available(history.entries[i])) return i;
    return null;
  };
  const mutate = (paneId: string, edit: (history: History) => History, membership?: string | null) => setState((previous) => {
    const history = previous.histories[paneId];
    if (!history) return previous;
    const updated = edit(history);
    const nextMembership = membership === undefined && updated !== history
      ? (viewOf(updated).kind === "session" ? (viewOf(updated) as Extract<ViewEntry, { kind: "session" }>).sessionId : null)
      : membership;
    const groups = nextMembership === undefined ? previous.groups : previous.groups.map((group) => {
      const index = group.panes.indexOf(paneId);
      if (index < 0) return group;
      const pair = [...group.sessions] as [string | null, string | null];
      pair[index] = nextMembership;
      return { ...group, sessions: pair };
    });
    return { ...previous, histories: updated === history ? previous.histories : { ...previous.histories, [paneId]: updated }, groups, activePaneId: paneId };
  });
  const pane = (paneId: string) => {
    const history = state.histories[paneId] ?? empty();
    const view = viewOf(history);
    const navigate = (entry: ViewEntry, membership?: string | null) => mutate(paneId, (current) => push(current, entry), membership);
    const editSelection = (edit: (entry: Extract<ViewEntry, { kind: "category" }>) => SubcategoryId[] | null) => mutate(paneId, (current) => {
      const entry = viewOf(current);
      if (entry.kind !== "category") return current;
      const selectedIds = edit(entry);
      if (selectedIds === null) return current;
      const entries = [...current.entries];
      entries[current.index] = { ...entry, selectedIds };
      return { ...current, entries };
    });
    return {
      view,
      selection: {
        categoryId: view.kind === "category" ? view.categoryId : null,
        selectedIds: new Set<SubcategoryId>(view.kind === "category" ? view.selectedIds : []),
        openCategory: (categoryId: CategoryId) => navigate({ kind: "category", categoryId, selectedIds: [] }),
        toggleSubcategory: (id: SubcategoryId) => editSelection((entry) => {
          if (!categoryById(entry.categoryId) || !selectableSubcategories(categoryById(entry.categoryId)!).some((subcategory) => subcategory.id === id)) return null;
          const next = new Set(entry.selectedIds);
          if (next.has(id)) next.delete(id); else next.add(id);
          return [...next];
        }),
        toggleAll: () => editSelection((entry) => {
          const category = categoryById(entry.categoryId);
          const all = category ? selectableSubcategories(category).map((subcategory) => subcategory.id) : [];
          return all.length ? (all.every((id) => entry.selectedIds.includes(id)) ? [] : all) : null;
        }),
      },
      canBack: seek(history, -1) !== null,
      canForward: seek(history, 1) !== null,
      back: () => mutate(paneId, (current) => { const index = seek(current, -1); return index === null ? current : { ...current, index }; }),
      forward: () => mutate(paneId, (current) => { const index = seek(current, 1); return index === null ? current : { ...current, index }; }),
      openHome: () => navigate(home, null),
      openSession: (sessionId: string) => navigate({ kind: "session", sessionId }, sessionId),
    };
  };
  const activeGroup = state.groups.find((group) => group.id === state.activeGroupId) ?? null;
  const activePaneId = activeGroup ? state.activePaneId : "main";
  const active = pane(activePaneId);
  const selectSession = (sessionId: string) => setState((previous) => {
    const group = previous.groups.find((item) => item.sessions.includes(sessionId));
    if (group) return { ...previous, activeGroupId: group.id, activePaneId: group.panes[group.sessions.indexOf(sessionId)] };
    return { ...previous, activeGroupId: null, activePaneId: "main", histories: { ...previous.histories, main: push(previous.histories.main, { kind: "session", sessionId }) } };
  });
  const split = (secondSessionId: string | null, anchorSessionId?: string, side: "left" | "right" = "right", requireFreeAnchor = false) => setState((previous) => {
    const current = previous.histories[previous.activeGroupId ? previous.activePaneId : "main"];
    const currentView = current && viewOf(current);
    const firstId = anchorSessionId ?? (currentView?.kind === "session" ? currentView.sessionId : null);
    if (!firstId || firstId === secondSessionId || !sessions.some((item) => item.id === firstId && !item.archived) || secondSessionId && !sessions.some((item) => item.id === secondSessionId && !item.archived) || requireFreeAnchor && previous.groups.some((group) => group.sessions.includes(firstId))) return previous;
    const historyOfSession = (sessionId: string): History => {
      if (current && currentView?.kind === "session" && currentView.sessionId === sessionId) return current;
      for (const group of previous.groups) {
        const index = group.sessions.indexOf(sessionId);
        if (index >= 0) return previous.histories[group.panes[index]] ?? { entries: [{ kind: "session", sessionId }], index: 0 };
      }
      return { entries: [{ kind: "session", sessionId }], index: 0 };
    };
    const firstHistory = historyOfSession(firstId);
    const secondHistory = secondSessionId ? historyOfSession(secondSessionId) : empty();
    const id = crypto.randomUUID();
    const left = id + "-left";
    const right = id + "-right";
    const group: SplitGroup = { id, panes: [left, right], sessions: side === "left" ? [secondSessionId, firstId] : [firstId, secondSessionId], ratio: 0.5, anchorSessionId };
    const displaced = previous.groups.filter((item) => item.sessions.includes(firstId) || !!secondSessionId && item.sessions.includes(secondSessionId));
    const histories = { ...previous.histories };
    for (const item of displaced) for (const paneId of item.panes) delete histories[paneId];
    const groups = [...previous.groups.filter((item) => !displaced.includes(item)), group];
    return { ...previous, groups, activeGroupId: id, activePaneId: side === "left" ? left : right,
      histories: { ...histories, [left]: side === "left" ? secondHistory : firstHistory, [right]: side === "left" ? firstHistory : secondHistory } };
  });
  const linkSessions = (draggedId: string, targetId: string, side: "left" | "right") => split(draggedId, targetId, side, true);
  const openInSplit = (sessionId: string) => {
    if (activeGroup?.sessions.includes(sessionId)) { selectSession(sessionId); return; }
    if (activeGroup && active.view.kind !== "session") setState((previous) => {
      const group = previous.groups.find((item) => item.id === previous.activeGroupId);
      if (!group) return previous;
      const displaced = previous.groups.find((item) => item.id !== group.id && item.sessions.includes(sessionId));
      const histories = { ...previous.histories, [previous.activePaneId]: push(previous.histories[previous.activePaneId], { kind: "session", sessionId }) };
      if (displaced) for (const paneId of displaced.panes) delete histories[paneId];
      const groups = previous.groups.filter((item) => item !== displaced).map((item) => {
        if (item.id !== group.id) return item;
        const pair = [...item.sessions] as [string | null, string | null];
        pair[item.panes.indexOf(previous.activePaneId)] = sessionId;
        return { ...item, sessions: pair };
      });
      return { ...previous, histories, groups };
    });
    else if (active.view.kind === "session" && active.view.sessionId !== sessionId) split(sessionId);
    else selectSession(sessionId);
  };
  const activatePane = (groupId: string, paneId: string) => setState((previous) =>
    previous.activeGroupId === groupId && previous.activePaneId === paneId ? previous :
    previous.groups.some((group) => group.id === groupId && group.panes.includes(paneId))
      ? { ...previous, activeGroupId: groupId, activePaneId: paneId } : previous);
  const focusPane = (paneId: string) => setState((previous) =>
    previous.activePaneId === paneId ? previous :
    previous.groups.some((group) => group.id === previous.activeGroupId && group.panes.includes(paneId))
      ? { ...previous, activePaneId: paneId } : previous);
  const updateRatio = (id: string, ratio: number) => setState((previous) => ({ ...previous, groups: previous.groups.map((group) => group.id === id ? { ...group, ratio: Math.max(0, Math.min(1, ratio)) } : group) }));
  const swapPanes = (id: string) => setState((previous) => ({ ...previous, groups: previous.groups.map((group) => group.id === id ? { ...group, panes: [group.panes[1], group.panes[0]], sessions: [group.sessions[1], group.sessions[0]] } : group) }));
  const separate = (id: string, keepPaneId?: string) => setState((previous) => {
    const group = previous.groups.find((item) => item.id === id);
    if (!group) return previous;
    const retained = keepPaneId ?? previous.activePaneId;
    const histories = { ...previous.histories, main: previous.histories[retained] ?? empty() };
    for (const paneId of group.panes) delete histories[paneId];
    return { ...previous, histories, groups: previous.groups.filter((item) => item.id !== id), activeGroupId: previous.activeGroupId === id ? null : previous.activeGroupId, activePaneId: previous.activeGroupId === id ? "main" : previous.activePaneId };
  });
  const removeSession = (sessionId: string) => setState((previous) => {
    const histories = Object.fromEntries(Object.entries(previous.histories).map(([id, history]) => {
      const before = history.entries.slice(0, history.index + 1).filter((entry) => entry.kind !== "session" || entry.sessionId !== sessionId);
      const after = history.entries.slice(history.index + 1).filter((entry) => entry.kind !== "session" || entry.sessionId !== sessionId);
      const entries = [...before, ...after];
      return [id, entries.length ? { entries, index: Math.max(0, before.length - 1) } : empty()];
    })) as Record<string, History>;
    const groups = previous.groups.map((group) => ({ ...group, sessions: group.sessions.map((id) => id === sessionId ? null : id) as [string | null, string | null] })).filter((group) => group.sessions.some(Boolean));
    return { ...previous, histories, groups, activeGroupId: groups.some((group) => group.id === previous.activeGroupId) ? previous.activeGroupId : null };
  });
  return { ...active, pane, activeGroup, activePaneId, groups: state.groups, selectSession, split, linkSessions, openInSplit, activatePane, focusPane, updateRatio, swapPanes, separate, removeSession };
}
