import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { chromeLayout, peekHoldWidth, sidebarTogglePosition, sidebarWidthLimit } from "./layout";
import { PEEK_OVERRUN } from "./tokens";
import { dockMotion, useMotionValue } from "./motion";
import { SidebarDock } from "./SidebarDock";
import { WindowBackdrop } from "./WindowBackdrop";
import { useSidebarPeek } from "./useSidebarPeek";
import { SIDEBAR_DEFAULT_WIDTH, SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH } from "./tokens";
import { SettingsModal } from "../features/settings/components/SettingsModal";
import { SidebarToggle } from "./SidebarToggle";

const appWindow = getCurrentWindow();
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
  const [open, setOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [dock, , animateDock] = useMotionValue(1);
  const peek = useSidebarPeek(!open, open, resizing);
  const shownWidth = Math.min(width, sidebarWidthLimit(size.width));
  const peekFrame = chromeLayout(size.width, size.height, shownWidth, 0, peek.progress).peek;
  const contentFrame = chromeLayout(size.width, size.height, shownWidth, dock, 0).card;
  const toggleStyle = sidebarTogglePosition(contentFrame, peekFrame);
  const holdWidth = peekFrame ? peekHoldWidth(shownWidth, peekFrame.x + (1 - peek.progress) * (shownWidth + PEEK_OVERRUN)) : 0;

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(node);
    const resizeSubscription = appWindow.onResized(() => {
      const rect = node.getBoundingClientRect(); setSize({ width: rect.width, height: rect.height });
    });
    return () => { observer.disconnect(); void resizeSubscription.then((unlisten) => unlisten()); };
  }, []);

  useEffect(() => {
    dockMotion(open ? 1 : 0, animateDock);
  }, [open, animateDock]);
  useEffect(() => { if (!resizing) peek.recheck(); }, [resizing, peek.recheck]);

  const changeWidth = useCallback((next: number) => {
    const clipped = Math.min(Math.max(next, SIDEBAR_MIN_WIDTH), Math.min(SIDEBAR_MAX_WIDTH, sidebarWidthLimit(size.width)));
    widthLive.current = clipped; setWidth(clipped);
  }, [size.width]);
  const finishResize = useCallback(() => { setResizing(false); localStorage.setItem(WIDTH_KEY, String(widthLive.current)); }, []);
  const toggle = useCallback(() => {
    peek.clear(); peek.reset();
    const next = !open; setOpen(next);
  }, [open, peek.clear, peek.reset]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable='true']")) return;
      if (settingsOpen) return;
      if (event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === "b") {
        event.preventDefault(); toggle();
      } else if (event.ctrlKey && !event.altKey && !event.metaKey && event.key === ",") {
        event.preventDefault(); setSettingsOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settingsOpen, toggle]);
  return <main ref={root} className="ardia-window" data-resizing={resizing} onPointerMove={(event) => { if (!settingsOpen) peek.pointerMove(event, holdWidth); }}
    onPointerLeave={() => { if (!settingsOpen) peek.pointerLeave(); }}>
    <WindowBackdrop />
    {!open && <div className="ardia-edge-watch" style={{ width: peek.edgeWidth }} onPointerEnter={peek.stripEnter} onPointerLeave={peek.stripLeave} aria-hidden="true" />}
    <SidebarDock width={size.width} height={size.height} sidebarWidth={shownWidth} dock={dock} open={open}
      settingsOpen={settingsOpen} onOpenSettings={() => setSettingsOpen(true)}
      peek={{ progress: peek.progress, live: peek.live, leaving: peek.leaving }} onPeekEnter={peek.clear} onPeekLeave={() => peek.hide()}
      onResizeWidth={changeWidth} onResizeStart={() => setResizing(true)} onResizeEnd={finishResize} />
    <SidebarToggle open={open} onToggle={toggle} style={toggleStyle} />
    <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
  </main>;
}
