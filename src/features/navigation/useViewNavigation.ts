import { useState } from "react";
import { categoryById, type CategoryId, type SubcategoryId } from "../catalog/categoryCatalog";
import { selectableSubcategories } from "../models/integratedModels";
import type { IdentificationSession } from "../sessions/sessionTypes";

export type ViewEntry =
  | { kind: "home" }
  | { kind: "category"; categoryId: CategoryId; selectedIds: SubcategoryId[] }
  | { kind: "session"; sessionId: string };

type HistoryState = { entries: ViewEntry[]; index: number };
const initialState: HistoryState = { entries: [{ kind: "home" }], index: 0 };

function sameView(a: ViewEntry, b: ViewEntry) {
  if (a.kind !== b.kind) return false;
  if (a.kind === "category" && b.kind === "category") return a.categoryId === b.categoryId;
  if (a.kind === "session" && b.kind === "session") return a.sessionId === b.sessionId;
  return true;
}

export function useViewNavigation(sessions: readonly IdentificationSession[]) {
  const [history, setHistory] = useState<HistoryState>(initialState);
  const view = history.entries[history.index];
  const isAvailable = (entry: ViewEntry) => entry.kind !== "session" || sessions.some((session) => session.id === entry.sessionId && !session.archived);
  const seek = (state: HistoryState, direction: -1 | 1) => {
    for (let index = state.index + direction; index >= 0 && index < state.entries.length; index += direction) {
      if (isAvailable(state.entries[index])) return index;
    }
    return null;
  };
  const navigate = (entry: ViewEntry) => setHistory((current) => {
    if (sameView(current.entries[current.index], entry)) {
      return current.index === current.entries.length - 1 ? current : { entries: current.entries.slice(0, current.index + 1), index: current.index };
    }
    const entries = [...current.entries.slice(0, current.index + 1), entry];
    return { entries, index: entries.length - 1 };
  });
  const back = () => setHistory((current) => {
    const index = seek(current, -1);
    return index === null ? current : { ...current, index };
  });
  const forward = () => setHistory((current) => {
    const index = seek(current, 1);
    return index === null ? current : { ...current, index };
  });
  const removeSession = (sessionId: string) => setHistory((current) => {
    const before = current.entries.slice(0, current.index + 1).filter((entry) => entry.kind !== "session" || entry.sessionId !== sessionId);
    const after = current.entries.slice(current.index + 1).filter((entry) => entry.kind !== "session" || entry.sessionId !== sessionId);
    const entries = [...before, ...after];
    return entries.length ? { entries, index: Math.max(0, before.length - 1) } : initialState;
  });
  const selectedIds = new Set<SubcategoryId>(view.kind === "category" ? view.selectedIds : []);
  const toggleSubcategory = (id: SubcategoryId) => setHistory((current) => {
    const entry = current.entries[current.index];
    const category = entry.kind === "category" ? categoryById(entry.categoryId) : null;
    if (!category || !selectableSubcategories(category).some((subcategory) => subcategory.id === id)) return current;
    const next = new Set(entry.selectedIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    const entries = [...current.entries];
    entries[current.index] = { ...entry, selectedIds: [...next] };
    return { ...current, entries };
  });
  const toggleAll = () => setHistory((current) => {
    const entry = current.entries[current.index];
    if (entry.kind !== "category") return current;
    const category = categoryById(entry.categoryId);
    const ids = category ? selectableSubcategories(category).map((subcategory) => subcategory.id) : [];
    if (ids.length === 0) return current;
    const allSelected = ids.every((id) => entry.selectedIds.includes(id));
    const entries = [...current.entries];
    entries[current.index] = { ...entry, selectedIds: allSelected ? [] : [...ids] };
    return { ...current, entries };
  });
  const selection = {
    categoryId: view.kind === "category" ? view.categoryId : null,
    selectedIds,
    openCategory: (categoryId: CategoryId) => navigate({ kind: "category", categoryId, selectedIds: [] }),
    toggleSubcategory,
    toggleAll,
  };
  return {
    view,
    selection,
    canBack: seek(history, -1) !== null,
    canForward: seek(history, 1) !== null,
    back,
    forward,
    openHome: () => navigate({ kind: "home" }),
    openSession: (sessionId: string) => navigate({ kind: "session", sessionId }),
    removeSession,
  };
}

export type CatalogSelection = ReturnType<typeof useViewNavigation>["selection"];
