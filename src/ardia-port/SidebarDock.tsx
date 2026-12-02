import { useRef, type PointerEvent } from "react";
import { chromeLayout } from "./layout";
import { SidebarPeek } from "./SidebarPeek";
import { SIDEBAR_DEFAULT_WIDTH } from "./tokens";
import { SettingsButton } from "../features/settings/components/SettingsButton";
export function SidebarDock({ width, height, sidebarWidth, dock, open, settingsOpen, onOpenSettings, peek, onPeekEnter, onPeekLeave, onResizeWidth, onResizeStart, onResizeEnd }: {
  width: number; height: number; sidebarWidth: number; dock: number; open: boolean;
  settingsOpen: boolean; onOpenSettings: () => void;
  peek: { progress: number; live: boolean; leaving: boolean };
  onPeekEnter: () => void; onPeekLeave: () => void; onResizeWidth: (width: number) => void; onResizeStart: () => void; onResizeEnd: () => void;
}) {
  const drag = useRef<{ pointer: number; x: number; width: number } | null>(null);
  const layout = chromeLayout(width, height, sidebarWidth, dock, 0);
  const asideStyle = layout.sidebar ? { left: layout.sidebar.x, width: sidebarWidth, height } : { left: -sidebarWidth, width: sidebarWidth, height };
  const pointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault(); drag.current = { pointer: e.pointerId, x: e.clientX, width: sidebarWidth };
    e.currentTarget.setPointerCapture(e.pointerId); onResizeStart();
  };
  const pointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d || d.pointer !== e.pointerId) return;
    onResizeWidth(d.width + e.clientX - d.x);
  };
  const pointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.pointer !== e.pointerId) return;
    drag.current = null; if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); onResizeEnd();
  };
  return <>
    <aside className="ardia-sidebar" style={asideStyle} aria-hidden={!open}>
      <div className="ardia-resize-handle" role="separator" aria-orientation="vertical" aria-label="Resize sidebar" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onDoubleClick={() => onResizeWidth(SIDEBAR_DEFAULT_WIDTH)} />
      <SettingsButton active={settingsOpen} onClick={onOpenSettings} />
    </aside>
    {peek.live && <SidebarPeek width={width} height={height} sidebarWidth={sidebarWidth} dock={0} peek={peek.progress} onEnter={onPeekEnter} onLeave={onPeekLeave}>
      <div className="ardia-peek-resize-handle" role="separator" aria-orientation="vertical" aria-label="Resize sidebar" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} />
    </SidebarPeek>}
    <section className="ardia-content-card" style={{ left: layout.card.x, top: layout.card.y, width: layout.card.width, height: layout.card.height }}>
      <div className="ardia-content-empty" />
    </section>
  </>;
}
