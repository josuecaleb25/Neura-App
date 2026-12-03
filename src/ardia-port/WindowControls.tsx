import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { runtime } from "../platform/runtime";

const appWindow = runtime.desktop ? getCurrentWindow() : null;
export const isWindows = appWindow !== null && navigator.userAgent.includes("Windows");

type WindowState = { maximized: boolean; fullscreen: boolean };

export function useWindowState() {
  const [state, setState] = useState<WindowState | null>(null);
  const refresh = useCallback(async () => {
    if (!appWindow) return;
    const [maximized, fullscreen] = await Promise.all([appWindow.isMaximized(), appWindow.isFullscreen()]);
    setState({ maximized, fullscreen });
  }, []);

  useEffect(() => {
    if (!isWindows || !appWindow) return;
    let disposed = false;
    const update = () => { if (!disposed) void refresh().catch(console.error); };
    update();
    const unlisteners: (() => void)[] = [];
    const subscriptions = [appWindow.onResized(update), appWindow.onFocusChanged(update)];
    for (const subscription of subscriptions) {
      void subscription.then((unlisten) => { if (disposed) unlisten(); else unlisteners.push(unlisten); }).catch(console.error);
    }
    return () => {
      disposed = true;
      unlisteners.forEach((unlisten) => unlisten());
    };
  }, [refresh]);

  return { state, refresh };
}

export function onWindowDragMouseDown(event: MouseEvent<HTMLElement>, refresh: () => Promise<void>) {
  if (!appWindow || event.button !== 0 || event.target !== event.currentTarget) return;
  const action = event.detail === 2 ? appWindow.toggleMaximize() : appWindow.startDragging();
  void action.then(refresh).catch(console.error);
}

function Glyph({ kind }: { kind: "minimize" | "maximize" | "restore" | "close" }) {
  if (kind === "minimize") return <span className="ardia-window-glyph-minimize" aria-hidden="true" />;
  if (kind === "maximize") return <span className="ardia-window-glyph-maximize" aria-hidden="true" />;
  if (kind === "restore") return <span className="ardia-window-glyph-restore" aria-hidden="true"><span /><span /></span>;
  return <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M1 1 9 9M9 1 1 9" fill="none" stroke="currentColor" strokeWidth="1" /></svg>;
}

export function WindowControls({ maximized, refresh }: { maximized: boolean; refresh: () => Promise<void> }) {
  const currentWindow = appWindow;
  if (!currentWindow) return null;
  const run = (action: () => Promise<void>) => { void action().then(refresh).catch(console.error); };
  return <div className="ardia-window-controls" role="group" aria-label="Controles de ventana">
    <button type="button" className="ardia-window-control" aria-label="Minimizar" onClick={() => run(() => currentWindow.minimize())}><Glyph kind="minimize" /></button>
    <button type="button" className="ardia-window-control" aria-label={maximized ? "Restaurar" : "Maximizar"} onClick={() => run(() => currentWindow.toggleMaximize())}><Glyph kind={maximized ? "restore" : "maximize"} /></button>
    <button type="button" className="ardia-window-control is-close" aria-label="Cerrar" onClick={() => { void currentWindow.close().catch(console.error); }}><Glyph kind="close" /></button>
  </div>;
}
