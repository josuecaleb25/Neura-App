import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { runtime } from "../platform/runtime";
import { chromeLayout, peekHoldWidth, sidebarTogglePosition, sidebarWidthLimit } from "./layout";
import { PEEK_OVERRUN } from "./tokens";
import { dockMotion, useMotionValue } from "./motion";
import { SidebarDock } from "./SidebarDock";
import { WindowBackdrop } from "./WindowBackdrop";
import { useSidebarPeek } from "./useSidebarPeek";
import { CONTENT_HEADER_HEIGHT, SIDEBAR_DEFAULT_WIDTH, SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH, SIDEBAR_TOGGLE_PLATE } from "./tokens";
import { SettingsModal } from "../features/settings/components/SettingsModal";
import { SidebarToggle } from "./SidebarToggle";
import { isWindows, onWindowDragMouseDown, useWindowState, WindowControls } from "./WindowControls";
import { SessionContextMenu, type SessionMenuAction } from "../features/sessions/SessionContextMenu";
import { SessionOverlayDialog, type SessionOverlay } from "../features/sessions/SessionOverlayDialog";
import { useSessionState } from "../features/sessions/useSessionState";
import { useSplitWorkspace } from "../features/navigation/useSplitWorkspace";
import { useSessionDrag } from "../features/sessions/useSessionDrag";
import { SessionDragLayer } from "../features/sessions/SessionDragLayer";

const appWindow = runtime.desktop ? getCurrentWindow() : null;
const WIDTH_KEY = "neura.ardia.sidebarWidth";
const savedWidth = () => {
  const value = Number(localStorage.getItem(WIDTH_KEY));
  return Number.isFinite(value) && value > 0 ? Math.max(SIDEBAR_MIN_WIDTH, Math.min(value, SIDEBAR_MAX_WIDTH)) : SIDEBAR_DEFAULT_WIDTH;
};

export function WindowChrome() {
  const root = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [width, setWidth] = useState(savedWidth);
  const widthLive = useRef(width);
  const [open, setOpen] = useState(() => !(runtime.web && window.innerWidth < 700));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menu, setMenu] = useState<{ id: string; anchor: HTMLButtonElement } | null>(null);
  const [overlay, setOverlay] = useState<SessionOverlay | null>(null);
  const [resizing, setResizing] = useState(false);
  const [dock, , animateDock] = useMotionValue(1);
  const sessionState = useSessionState();
  const navigation = useSplitWorkspace(sessionState.sessions);
  const activeSession = navigation.view.kind === "session" ? sessionState.sessions.find((session) => session.id === navigation.view.sessionId && !session.archived) ?? null : null;
  const sessionDrag = useSessionDrag(root, sessionState.sessions, navigation.groups, activeSession?.id ?? null, navigation.activeGroup?.id ?? null, navigation.linkSessions, !settingsOpen && !menu && !overlay && !resizing);
  const { state: windowState, refresh: refreshWindowState } = useWindowState();
  const mobileWeb = runtime.web && size.width < 700;
  const dragEnabled = isWindows && windowState !== null && !windowState.fullscreen;
  const dragWindow = (event: MouseEvent<HTMLElement>) => {
    if (dragEnabled && !settingsOpen) onWindowDragMouseDown(event, refreshWindowState);
  };
  const peek = useSidebarPeek(!open, open, resizing || menu !== null || overlay !== null || sessionDrag.active);
  const shownWidth = Math.min(width, sidebarWidthLimit(size.width));
  const peekFrame = chromeLayout(size.width, size.height, shownWidth, 0, peek.progress).peek;
  const contentFrame = chromeLayout(size.width, size.height, shownWidth, mobileWeb ? 0 : dock, 0).card;
  const toggleStyle = sidebarTogglePosition(contentFrame, peekFrame);
  if (mobileWeb && open) toggleStyle.left = Math.min(shownWidth, Math.max(0, size.width - 32)) + 6;
  const headerLeft = toggleStyle.left - contentFrame.x + SIDEBAR_TOGGLE_PLATE + 8;
  const holdWidth = peekFrame ? peekHoldWidth(shownWidth, peekFrame.x + (1 - peek.progress) * (shownWidth + PEEK_OVERRUN)) : 0;

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(node);
    const resizeSubscription = appWindow?.onResized(() => {
      const rect = node.getBoundingClientRect(); setSize({ width: rect.width, height: rect.height });
    });
    return () => { observer.disconnect(); if (resizeSubscription) void resizeSubscription.then((unlisten) => unlisten()); };
  }, []);

  useEffect(() => {
    dockMotion(open ? 1 : 0, animateDock);
  }, [open, animateDock]);
  useEffect(() => { if (!resizing && !menu && !overlay) peek.recheck(); }, [resizing, menu, overlay, peek.recheck]);
  useEffect(() => { if (settingsOpen) peek.reset(); }, [settingsOpen, peek.reset]);

  const changeWidth = useCallback((next: number) => {
    const clipped = Math.min(Math.max(next, SIDEBAR_MIN_WIDTH), Math.min(SIDEBAR_MAX_WIDTH, sidebarWidthLimit(size.width)));
    widthLive.current = clipped; setWidth(clipped);
  }, [size.width]);
  const finishResize = useCallback(() => { setResizing(false); localStorage.setItem(WIDTH_KEY, String(widthLive.current)); }, []);
  const toggle = useCallback(() => {
    peek.clear(); peek.reset();
    setMenu(null);
    const next = !open; setOpen(next);
  }, [open, peek.clear, peek.reset]);
  const closeMenu = useCallback((restoreFocus = false) => {
    if (restoreFocus) menu?.anchor.focus({ preventScroll: true });
    setMenu(null);
  }, [menu]);
  const openMenu = (id: string, anchor: HTMLButtonElement) => {
    peek.clear();
    setMenu((current) => current?.id === id ? null : { id, anchor });
  };
  const selectSession = (id: string) => {
    if (!sessionState.sessions.some((session) => session.id === id && !session.archived)) return;
    setMenu(null); navigation.selectSession(id);
  };
  const showHome = () => { setMenu(null); navigation.openHome(); };
  const startSession = (paneId: string) => {
    const target = navigation.pane(paneId);
    if (!target.selection.categoryId) return;
    const id = sessionState.createSession(target.selection.categoryId, [...target.selection.selectedIds]);
    if (id) target.openSession(id);
  };
  const useCustomModel = (modelId: string) => {
    const id = sessionState.createCustomSession(modelId);
    if (id) navigation.selectSession(id);
  };
  const restoreSession = (id: string) => { sessionState.restoreSession(id); navigation.selectSession(id); };
  const deleteSession = (id: string) => { sessionState.deleteSession(id); navigation.removeSession(id); };
  const searchSessions = (button: HTMLButtonElement) => {
    peek.pointerLeave();
    peek.clear();
    setMenu(null);
    setOverlay({ kind: "search", returnFocus: button });
  };
  const focusSessionRow = (id: string) => requestAnimationFrame(() => {
    const row = Array.from(document.querySelectorAll<HTMLElement>(".neura-session-row, .neura-split-sidebar-slot")).find((item) => item.dataset.sessionId === id && item.closest(".ardia-sidebar")?.getAttribute("aria-hidden") !== "true");
    row?.querySelector<HTMLButtonElement>(".neura-session-select, .neura-split-sidebar-select")?.focus({ preventScroll: true });
  });
  const menuAction = (action: SessionMenuAction, id: string) => {
    const returnFocus = menu?.anchor;
    setMenu(null);
    if (action === "pin") { sessionState.togglePin(id); focusSessionRow(id); }
    else if (action === "duplicate") { const copyId = sessionState.duplicateSession(id); if (copyId) { navigation.selectSession(copyId); focusSessionRow(copyId); } }
    else if (action === "split") { navigation.openInSplit(id); }
    else if (action === "archive") {
      sessionState.archiveSession(id);
      navigation.removeSession(id);
      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(".ardia-sidebar:not([aria-hidden='true']) .neura-sidebar-actions button")?.focus({ preventScroll: true }));
    }
    else if (returnFocus) {
      peek.pointerLeave();
      peek.clear();
      setOverlay({ kind: action, sessionId: id, returnFocus });
    }
  };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable='true']")) return;
      if (settingsOpen || overlay) return;
      if (event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === "b") {
        event.preventDefault(); toggle();
      } else if (event.ctrlKey && !event.altKey && !event.metaKey && event.key === ",") {
        event.preventDefault(); setMenu(null); setSettingsOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settingsOpen, overlay, toggle]);
  const menuSession = menu ? sessionState.sessions.find((session) => session.id === menu.id && !session.archived) : null;
  const showWindowControls = isWindows && windowState !== null && !windowState.fullscreen;
  return <main ref={root} className="ardia-window" style={{ "--neura-header-height": `${CONTENT_HEADER_HEIGHT}px` } as CSSProperties} data-resizing={resizing} data-window-controls={showWindowControls} data-mobile-web={mobileWeb} onMouseDown={dragWindow} onPointerMove={(event) => { if (!settingsOpen && !overlay) peek.pointerMove(event, holdWidth); }}
    onPointerLeave={() => { if (!settingsOpen && !overlay) peek.pointerLeave(); }}>
    <WindowBackdrop />
    {!open && <div className="ardia-edge-watch" style={{ width: peek.edgeWidth }} onPointerEnter={peek.stripEnter} onPointerLeave={peek.stripLeave} aria-hidden="true" />}
    <SidebarDock width={size.width} height={size.height} sidebarWidth={shownWidth} dock={dock} open={open} mobileWeb={mobileWeb}
      dragEnabled={dragEnabled} onWindowDrag={dragWindow}
      settingsOpen={settingsOpen} onOpenSettings={() => { setMenu(null); setSettingsOpen(true); }}
      sessions={sessionState.sessions} customModels={sessionState.customModels} customModelsError={sessionState.customModelsError} navigation={navigation} sessionDrag={sessionDrag} headerLeft={headerLeft} menuSessionId={menu?.id ?? null}
      onShowHome={showHome} onSearch={searchSessions} onSelectSession={selectSession} onOpenMenu={openMenu}
      onStartSession={startSession} onAddImage={sessionState.addImage} onRemoveImage={sessionState.removeImage} onSendPending={sessionState.sendPending} onCancelImage={sessionState.cancelImage}
      onImportModel={sessionState.importModel} onRenameModel={sessionState.renameModel} onDeleteModel={sessionState.deleteModel} onUseModel={useCustomModel}
      peek={{ progress: peek.progress, live: peek.live, leaving: peek.leaving }} onPeekEnter={peek.clear} onPeekLeave={() => peek.hide()}
      onResizeWidth={changeWidth} onResizeStart={() => setResizing(true)} onResizeEnd={finishResize} />
    <SessionDragLayer drag={sessionDrag} sessions={sessionState.sessions} />
    <SidebarToggle open={open} onToggle={toggle} style={toggleStyle} />
    {showWindowControls && windowState && <WindowControls maximized={windowState.maximized} refresh={refreshWindowState} />}
    {menu && menuSession && root.current && <SessionContextMenu session={menuSession} anchor={menu.anchor} root={root.current} canSplit={activeSession?.id !== menuSession.id && (activeSession !== null || !!navigation.activeGroup)} onClose={closeMenu} onAction={menuAction} />}
    <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    <SessionOverlayDialog overlay={overlay} sessions={sessionState.sessions} activeId={activeSession?.id ?? null} onClose={() => setOverlay(null)} onSelect={selectSession} onRestore={restoreSession} onRename={sessionState.renameSession} onDelete={deleteSession} />
  </main>;
}
