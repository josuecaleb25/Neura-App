import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import type { IdentificationSession } from "./sessionTypes";
import { SessionActionDialog } from "./SessionActionDialog";
import { SessionSearchModal } from "./SessionSearchModal";
import "./sessions.css";

export type SessionOverlay = { kind: "search"; returnFocus: HTMLElement } | { kind: "rename" | "delete"; sessionId: string; returnFocus: HTMLElement };

export function SessionOverlayDialog({ overlay, sessions, activeId, onClose, onSelect, onRestore, onRename, onDelete }: {
  overlay: SessionOverlay | null; sessions: IdentificationSession[]; activeId: string | null; onClose: () => void;
  onSelect: (id: string) => void; onRestore: (id: string) => void;
  onRename: (id: string, name: string) => void; onDelete: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const priorFocus = useRef<HTMLElement | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const openFrame = useRef<number | undefined>(undefined);
  const restoreFrame = useRef<number | undefined>(undefined);
  const [entered, setEntered] = useState(false);
  const [closing, setClosing] = useState(false);
  const sessionSnapshot = useRef<IdentificationSession | null>(null);
  const foundSession = overlay && overlay.kind !== "search" ? sessions.find((item) => item.id === overlay.sessionId) : null;
  const session = foundSession ?? sessionSnapshot.current;

  useEffect(() => { if (foundSession) sessionSnapshot.current = foundSession; }, [foundSession]);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (openFrame.current !== undefined) window.cancelAnimationFrame(openFrame.current);
    if (restoreFrame.current !== undefined) window.cancelAnimationFrame(restoreFrame.current);
    openFrame.current = restoreFrame.current = undefined;
    if (overlay) {
      if (closeTimer.current !== undefined) window.clearTimeout(closeTimer.current);
      closeTimer.current = undefined;
      priorFocus.current = overlay.returnFocus;
      setEntered(false); setClosing(false);
      if (!element.open) element.showModal();
      openFrame.current = requestAnimationFrame(() => {
        openFrame.current = undefined;
        element.querySelector<HTMLElement>("[data-initial-focus]")?.focus({ preventScroll: true });
        setEntered(true);
      });
    } else if (element.open) {
      element.close();
      setEntered(false); setClosing(false);
      restoreFrame.current = requestAnimationFrame(() => {
        restoreFrame.current = undefined;
        const target = priorFocus.current;
        if (target?.isConnected) target.focus({ preventScroll: true });
        else document.querySelector<HTMLElement>(".ardia-sidebar-toggle")?.focus({ preventScroll: true });
      });
    }
  }, [overlay]);
  useEffect(() => () => {
    if (closeTimer.current !== undefined) window.clearTimeout(closeTimer.current);
    if (openFrame.current !== undefined) window.cancelAnimationFrame(openFrame.current);
    if (restoreFrame.current !== undefined) window.cancelAnimationFrame(restoreFrame.current);
  }, []);

  const requestClose = () => {
    if (closing) return;
    setClosing(true);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) onClose();
    else closeTimer.current = window.setTimeout(onClose, 140);
  };
  const select = (item: IdentificationSession) => {
    if (item.archived) onRestore(item.id); else onSelect(item.id);
    requestClose();
  };
  const backdrop = (event: MouseEvent<HTMLDialogElement>) => { if (event.target === event.currentTarget) requestClose(); };
  return <dialog ref={dialog} className={`neura-session-dialog${overlay?.kind === "search" ? " is-search" : " is-action"}${entered && !closing ? " is-open" : ""}${closing ? " is-closing" : ""}`} aria-modal="true" aria-label={overlay?.kind === "search" ? "Buscar sesiones" : overlay?.kind === "rename" ? "Renombrar sesión" : "Eliminar sesión"} onCancel={(event) => { event.preventDefault(); requestClose(); }} onClick={backdrop} onPointerMove={(event) => event.stopPropagation()}>
    {overlay?.kind === "search" ? <SessionSearchModal sessions={sessions} activeId={activeId} onClose={requestClose} onSelect={select} /> : session && overlay && <SessionActionDialog key={session.id + overlay.kind} action={overlay.kind as "rename" | "delete"} session={session} onClose={requestClose} onRename={(name) => { onRename(session.id, name); requestClose(); }} onDelete={() => { onDelete(session.id); requestClose(); }} />}
  </dialog>;
}
