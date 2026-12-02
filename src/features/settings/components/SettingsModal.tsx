import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { filterSettingsTabs, type SettingsTabId } from "../lib/navigation";
import { SettingsSidebar } from "./SettingsSidebar";
import { SettingsPanel } from "./SettingsPanel";
import { SettingsIcon } from "./SettingsIcons";
import "../styles/settings.css";

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const priorFocus = useRef<HTMLElement | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const openFrame = useRef<number | undefined>(undefined);
  const [closing, setClosing] = useState(false);
  const [entered, setEntered] = useState(false);
  const [active, setActive] = useState<SettingsTabId>("account");
  const [query, setQuery] = useState("");
  const visible = useMemo(() => filterSettingsTabs(query), [query]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (openFrame.current !== undefined) window.cancelAnimationFrame(openFrame.current);
    if (open) {
      window.clearTimeout(closeTimer.current);
      setClosing(false);
      setEntered(false);
      priorFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (!element.open) element.showModal();
      openFrame.current = requestAnimationFrame(() => {
        openFrame.current = undefined;
        if (!element.open) return;
        setEntered(true);
        element.querySelector<HTMLInputElement>(".settings-search input")?.focus();
      });
    } else {
      if (openFrame.current !== undefined) window.cancelAnimationFrame(openFrame.current);
      openFrame.current = undefined;
      if (element.open) element.close();
      setQuery("");
      setClosing(false); setEntered(false);
      requestAnimationFrame(() => priorFocus.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    if (!visible.some((item) => item.id === active) && visible[0]) setActive(visible[0].id);
  }, [active, visible]);
  useEffect(() => () => {
    window.clearTimeout(closeTimer.current);
    if (openFrame.current !== undefined) window.cancelAnimationFrame(openFrame.current);
  }, []);

  const requestClose = () => {
    if (closing) return;
    setClosing(true);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      onClose();
      return;
    }
    closeTimer.current = window.setTimeout(onClose, 170);
  };
  const closeFromBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) requestClose();
  };

  return <dialog ref={dialog} className={`settings-modal${open && entered && !closing ? " is-open" : ""}${closing ? " is-closing" : ""}`} aria-modal="true" aria-labelledby="settings-title" onCancel={(event) => { event.preventDefault(); requestClose(); }} onClick={closeFromBackdrop} onPointerMove={(event) => event.stopPropagation()}>
    <div className="settings-modal-frame">
      <SettingsSidebar active={active} onSelect={setActive} query={query} onQueryChange={setQuery} onClearSearch={() => setQuery("")} />
      <main className="settings-main">
        <button className="settings-close" type="button" aria-label="Cerrar configuración" title="Cerrar" onClick={requestClose}><SettingsIcon name="close" size={16} /></button>
        {visible.length ? <SettingsPanel tab={active} /> : <section className="settings-no-results" role="status"><SettingsIcon name="search" size={22} /><h1 id="settings-title">Sin resultados</h1><p>No encontramos ajustes para “{query.trim()}”.</p><button type="button" onClick={() => { setQuery(""); document.querySelector<HTMLInputElement>(".settings-search input")?.focus(); }}>Limpiar búsqueda</button></section>}
      </main>
    </div>
  </dialog>;
}
