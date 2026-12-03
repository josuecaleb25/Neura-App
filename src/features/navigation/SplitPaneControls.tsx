import { useEffect, useRef, useState } from "react";
import { HomeIcon } from "../home/HomeIcon";

export function SplitGlyph({ size = 19 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.55" aria-hidden="true">
    <rect x="2.2" y="3.6" width="6.9" height="12.8" rx="1.65" />
    <rect x="10.9" y="3.6" width="6.9" height="12.8" rx="1.65" />
  </svg>;
}

export function SplitPaneControls({ onSwap, onSeparate, onClose }: {
  onSwap: () => void; onSeparate: () => void; onClose: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    if (document.documentElement.dataset.inputModality === "keyboard") root.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
    return () => { document.removeEventListener("pointerdown", outside, true); document.removeEventListener("keydown", escape, true); };
  }, [open]);
  return <div ref={root} className="neura-pane-actions">
    <button ref={trigger} className="neura-nav-button" type="button" title="Vista dividida" aria-label="Opciones de vista dividida" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}><SplitGlyph /></button>
    <button className="neura-nav-button" type="button" title="Cerrar panel" aria-label="Cerrar panel" onClick={onClose}><HomeIcon name="close" size={19} /></button>
    {open && <div className="neura-split-menu" role="menu" aria-label="Vista dividida" onKeyDown={(event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=menuitem]"));
      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(current + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
      event.preventDefault();
    }}>
      <button type="button" role="menuitem" title="Intercambiar paneles" onClick={() => { setOpen(false); onSwap(); }}><HomeIcon name="swap_horiz" size={17} /><span>Intercambiar paneles</span></button>
      <button type="button" role="menuitem" title="Separar sesiones" onClick={() => { setOpen(false); onSeparate(); }}><SplitGlyph size={17} /><span>Separar sesiones</span></button>
      <button className="neura-split-menu-close" type="button" role="menuitem" title="Cerrar panel" onClick={() => { setOpen(false); onClose(); }}><HomeIcon name="close" size={17} /><span>Cerrar panel</span></button>
    </div>}
  </div>;
}
