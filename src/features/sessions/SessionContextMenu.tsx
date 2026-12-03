import { useEffect, useRef, type KeyboardEvent } from "react";
import { HomeIcon, type HomeIconName } from "../home/HomeIcon";
import { sessionHasMultipleCategories, type IdentificationSession } from "./sessionTypes";
import "./sessions.css";

export type SessionMenuAction = "pin" | "rename" | "duplicate" | "split" | "archive" | "delete";

export function SessionContextMenu({ session, anchor, root, canSplit, onClose, onAction }: {
  session: IdentificationSession; anchor: HTMLButtonElement; root: HTMLElement;
  canSplit: boolean;
  onClose: (restoreFocus?: boolean) => void; onAction: (action: SessionMenuAction, id: string) => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const rootRect = root.getBoundingClientRect();
  const anchorRect = anchor.getBoundingClientRect();
  const edge = 8;
  const menuWidth = Math.min(220, Math.max(0, rootRect.width - edge * 2));
  const menuHeight = Math.min(234, Math.max(0, rootRect.height - edge * 2));
  const right = anchorRect.right - rootRect.left + edge;
  const leftSide = anchorRect.left - rootRect.left - menuWidth - edge;
  const left = right + menuWidth <= rootRect.width - edge ? right : leftSide >= edge ? leftSide : Math.max(edge, rootRect.width - menuWidth - edge);
  const top = Math.max(edge, Math.min(anchorRect.top - rootRect.top - 7, rootRect.height - menuHeight - edge));

  useEffect(() => {
    if (document.documentElement.dataset.inputModality === "keyboard") menu.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const outside = (event: PointerEvent) => {
      if (menu.current?.contains(event.target as Node) || anchor.contains(event.target as Node)) return;
      onClose();
    };
    const outsideFocus = (event: FocusEvent) => {
      if (menu.current?.contains(event.target as Node) || anchor.contains(event.target as Node)) return;
      onClose();
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose(true);
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outsideFocus, true);
    document.addEventListener("keydown", escape, true);
    return () => { document.removeEventListener("pointerdown", outside, true); document.removeEventListener("focusin", outsideFocus, true); document.removeEventListener("keydown", escape, true); };
  }, [anchor, onClose]);

  const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "ArrowDown" ? (index + 1) % buttons.length : event.key === "ArrowUp" ? (index - 1 + buttons.length) % buttons.length : event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    buttons[next]?.focus();
  };
  const items: { action: SessionMenuAction; label: string; icon: HomeIconName }[] = [
    { action: "pin", label: session.pinned ? "Desfijar" : "Fijar", icon: "keep" },
    { action: "rename", label: "Renombrar", icon: "edit" },
    { action: "duplicate", label: "Duplicar", icon: "content_copy" },
    { action: "split", label: "Abrir en vista dividida", icon: "vertical_split" },
    { action: "archive", label: "Archivar", icon: "archive" },
    { action: "delete", label: "Eliminar", icon: "delete" },
  ];
  const legacyMultiple = sessionHasMultipleCategories(session);
  return <div ref={menu} className="neura-session-menu" role="menu" aria-label={`Opciones de ${session.name}`} style={{ left, top, width: menuWidth, maxHeight: menuHeight }} onKeyDown={moveFocus}>
    {items.map(({ action, label, icon }) => {
      const disabled = action === "duplicate" && legacyMultiple || action === "split" && !canSplit;
      return <button key={action} className={action === "delete" ? "is-destructive" : ""} type="button" role="menuitem" aria-disabled={disabled} title={action === "duplicate" && legacyMultiple ? "Esta sesión anterior combina varias categorías y no puede duplicarse" : action === "split" && !canSplit ? "Abre otra sesión para dividir la vista" : undefined} onClick={() => { if (!disabled) onAction(action, session.id); }}><HomeIcon name={icon} size={18} /><span>{label}</span></button>;
    })}
  </div>;
}
