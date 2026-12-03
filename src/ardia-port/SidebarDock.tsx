import { useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { chromeLayout } from "./layout";
import { SidebarPeek } from "./SidebarPeek";
import { SIDEBAR_DEFAULT_WIDTH } from "./tokens";
import { HomeView } from "../features/home/HomeView";
import { SplitGlyph, SplitPaneControls } from "../features/navigation/SplitPaneControls";
import { SidebarContent } from "../features/home/SidebarContent";
import { IdentificationView } from "../features/identification/IdentificationView";
import { ContentHeader } from "../features/navigation/ContentHeader";
import type { IdentificationSession } from "../features/sessions/sessionTypes";
import type { CustomModel } from "../features/models/customModelStore";
import type { SessionDragApi } from "../features/sessions/useSessionDrag";
import type { useSplitWorkspace, SplitGroup } from "../features/navigation/useSplitWorkspace";

type Navigation = ReturnType<typeof useSplitWorkspace>;
type Pane = ReturnType<Navigation["pane"]>;
const scrollSelectors = [".neura-home", ".neura-identification-history", ".neura-identification-empty-scroll"];

function PaneScrollMemory({ viewKey, children }: { viewKey: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    for (const selector of scrollSelectors) {
      const element = root.current?.querySelector<HTMLElement>(selector);
      if (element) element.scrollTop = positions.current.get(viewKey + selector) ?? 0;
    }
  }, [viewKey]);
  return <div ref={root} className="ardia-content-empty" onScrollCapture={(event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const selector = scrollSelectors.find((item) => target.matches(item));
    if (selector) positions.current.set(viewKey + selector, target.scrollTop);
  }}>{children}</div>;
}

function SplitDivider({ group, left, width, onResize }: { group: SplitGroup; left: number; width: number; onResize: (id: string, ratio: number) => void }) {
  const drag = useRef<{ pointer: number; x: number; ratio: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const gap = 9;
  const free = Math.max(1, width - gap);
  const minimum = Math.min(220, free / 2);
  const ratio = Math.max(minimum / free, Math.min(1 - minimum / free, group.ratio));
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || start.pointer !== event.pointerId) return;
    const desired = start.ratio + (event.clientX - start.x) / free;
    onResize(group.id, Math.max(minimum / free, Math.min(1 - minimum / free, desired)));
  };
  const stop = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.pointer !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  return <div className={"neura-split-divider" + (dragging ? " is-dragging" : "")} style={{ left }} role="separator" aria-label="Redimensionar paneles" aria-orientation="vertical" aria-valuemin={Math.round(minimum / free * 100)} aria-valuemax={Math.round((1 - minimum / free) * 100)} aria-valuenow={Math.round(ratio * 100)} tabIndex={0}
    onPointerDown={(event) => { if (event.button !== 0) return; event.preventDefault(); drag.current = { pointer: event.pointerId, x: event.clientX, ratio }; setDragging(true); event.currentTarget.setPointerCapture(event.pointerId); }}
    onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onDoubleClick={() => onResize(group.id, 0.5)}
    onKeyDown={(event) => {
      if (event.key === "Home") onResize(group.id, minimum / free);
      else if (event.key === "End") onResize(group.id, 1 - minimum / free);
      else if (event.key === "ArrowLeft" || event.key === "ArrowRight") onResize(group.id, Math.max(minimum / free, Math.min(1 - minimum / free, ratio + (event.key === "ArrowLeft" ? -0.02 : 0.02))));
      else return;
      event.preventDefault();
    }}><span /></div>;
}

export function SidebarDock({ width, height, sidebarWidth, dock, open, mobileWeb, dragEnabled, onWindowDrag, settingsOpen, onOpenSettings, sessions, customModels, customModelsError, navigation, sessionDrag, headerLeft, menuSessionId, onShowHome, onSearch, onSelectSession, onOpenMenu, onStartSession, onAddImage, onRemoveImage, onSendPending, onCancelImage, onImportModel, onRenameModel, onDeleteModel, onUseModel, peek, onPeekEnter, onPeekLeave, onResizeWidth, onResizeStart, onResizeEnd }: {
  width: number; height: number; sidebarWidth: number; dock: number; open: boolean; mobileWeb: boolean;
  dragEnabled: boolean; onWindowDrag: (event: MouseEvent<HTMLElement>) => void;
  settingsOpen: boolean; onOpenSettings: () => void;
  sessions: IdentificationSession[]; customModels: readonly CustomModel[]; customModelsError: string; navigation: Navigation; sessionDrag: SessionDragApi; headerLeft: number; menuSessionId: string | null;
  onShowHome: () => void; onSearch: (button: HTMLButtonElement) => void; onSelectSession: (id: string) => void;
  onOpenMenu: (id: string, button: HTMLButtonElement) => void; onStartSession: (paneId: string) => void;
  onAddImage: (sessionId: string, file: File) => void; onRemoveImage: (sessionId: string, imageId: string) => void; onSendPending: (sessionId: string) => void; onCancelImage: (sessionId: string, imageId: string) => void;
  onImportModel: (files: readonly File[], name: string) => Promise<CustomModel>; onRenameModel: (id: string, name: string) => Promise<void>; onDeleteModel: (id: string) => Promise<void>; onUseModel: (id: string) => void;
  peek: { progress: number; live: boolean; leaving: boolean };
  onPeekEnter: () => void; onPeekLeave: () => void; onResizeWidth: (width: number) => void; onResizeStart: () => void; onResizeEnd: () => void;
}) {
  const drag = useRef<{ pointer: number; x: number; width: number } | null>(null);
  const layout = chromeLayout(width, height, sidebarWidth, mobileWeb ? 0 : dock, 0);
  const asideStyle = mobileWeb && open ? { left: 0, width: Math.min(sidebarWidth, Math.max(0, width - 32)), height } : layout.sidebar ? { left: layout.sidebar.x, width: sidebarWidth, height } : { left: -sidebarWidth, width: sidebarWidth, height };
  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault(); drag.current = { pointer: event.pointerId, x: event.clientX, width: sidebarWidth };
    event.currentTarget.setPointerCapture(event.pointerId); onResizeStart();
  };
  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current; if (!start || start.pointer !== event.pointerId) return;
    onResizeWidth(start.width + event.clientX - start.x);
  };
  const pointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.pointer !== event.pointerId) return;
    drag.current = null; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); onResizeEnd();
  };
  const sidebarProps = {
    sessions, activeId: navigation.view.kind === "session" ? navigation.view.sessionId : null, menuSessionId,
    groups: navigation.groups, activeGroupId: navigation.activeGroup?.id ?? null, activePaneId: navigation.activePaneId,
    drag: sessionDrag, settingsOpen, onShowHome, onSearch, onSelectSession, onOpenMenu, onActivatePane: navigation.activatePane, onOpenSettings,
  };
  const paneView = (paneId: string, pane: Pane, group: SplitGroup | null, index: number, visible: boolean, paneWidth?: number) => {
    const session = pane.view.kind === "session" ? sessions.find((item) => item.id === pane.view.sessionId && !item.archived) ?? null : null;
    const focused = group?.id === navigation.activeGroup?.id && navigation.activePaneId === paneId;
    const other = group?.panes[index === 0 ? 1 : 0];
    const actions = group
      ? <SplitPaneControls onSwap={() => navigation.swapPanes(group.id)} onSeparate={() => navigation.separate(group.id, paneId)} onClose={() => other && navigation.separate(group.id, other)} />
      : session && <div className="neura-pane-actions"><button className="neura-nav-button" type="button" title="Nueva sesión en vista dividida" aria-label="Nueva sesión en vista dividida" onClick={() => navigation.split(null)}><SplitGlyph /></button></div>;
    return <div key={paneId} className={"neura-workspace-pane" + (focused ? " is-focused" : "")} data-rightmost={group ? index === 1 : true} style={paneWidth === undefined ? undefined : { width: paneWidth }} aria-hidden={!visible} inert={!visible} onPointerDown={() => group && navigation.focusPane(paneId)}>
      {dragEnabled && <div className="ardia-window-drag-region" onMouseDown={onWindowDrag} aria-hidden="true" />}
      <ContentHeader view={pane.view} session={session} customModels={customModels} left={group && index === 1 ? 10 : headerLeft} canBack={pane.canBack} canForward={pane.canForward} onBack={pane.back} onForward={pane.forward} actions={actions} />
      <PaneScrollMemory viewKey={pane.view.kind === "session" ? "session:" + pane.view.sessionId : pane.view.kind === "category" ? "category:" + pane.view.categoryId : "home"}>{session ? <IdentificationView key={session.id} session={session} customModels={customModels} visible={visible && !settingsOpen} onAddImage={(file) => onAddImage(session.id, file)} onRemoveImage={(imageId) => onRemoveImage(session.id, imageId)} onSendPending={() => onSendPending(session.id)} onCancelImage={(imageId) => onCancelImage(session.id, imageId)} /> : <HomeView selection={pane.selection} onStartSession={() => onStartSession(paneId)} customModels={customModels} customModelsError={customModelsError} onImportModel={onImportModel} onRenameModel={onRenameModel} onDeleteModel={onDeleteModel} onUseModel={onUseModel} />}</PaneScrollMemory>
    </div>;
  };
  const gap = 9;
  const free = Math.max(0, layout.card.width - gap);
  return <>
    <aside className="ardia-sidebar" style={asideStyle} aria-hidden={!open} inert={!open}>
      {dragEnabled && open && <div className="ardia-window-drag-region is-sidebar" onMouseDown={onWindowDrag} aria-hidden="true" />}
      <div className="ardia-resize-handle" role="separator" aria-orientation="vertical" aria-label="Resize sidebar" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onDoubleClick={() => onResizeWidth(SIDEBAR_DEFAULT_WIDTH)} />
      <SidebarContent {...sidebarProps} />
    </aside>
    {peek.live && <SidebarPeek width={width} height={height} sidebarWidth={sidebarWidth} dock={0} peek={peek.progress} onEnter={onPeekEnter} onLeave={onPeekLeave}>
      <div className="ardia-peek-resize-handle" role="separator" aria-orientation="vertical" aria-label="Resize sidebar" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} />
      <SidebarContent {...sidebarProps} />
    </SidebarPeek>}
    <section className={"ardia-content-card" + (navigation.activeGroup ? " is-split" : "")} style={{ left: layout.card.x, top: layout.card.y, width: layout.card.width, height: layout.card.height }}>
      <div className="neura-single-workspace" hidden={!!navigation.activeGroup}>{paneView("main", navigation.pane("main"), null, 0, !navigation.activeGroup)}</div>
      {navigation.groups.map((group) => {
        const shown = navigation.activeGroup?.id === group.id;
        const minimum = Math.min(220, free / 2);
        const left = Math.round(Math.max(minimum, Math.min(free - minimum, free * group.ratio)));
        return <div key={group.id} className="neura-split-workspace" hidden={!shown}>
          {group.panes.map((paneId, index) => paneView(paneId, navigation.pane(paneId), group, index, shown, index === 0 ? left : free - left))}
          {shown && <SplitDivider group={group} left={left} width={layout.card.width} onResize={navigation.updateRatio} />}
        </div>;
      })}
    </section>
  </>;
}
