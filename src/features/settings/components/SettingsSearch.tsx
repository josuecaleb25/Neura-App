import { useRef, type KeyboardEvent } from "react";
import { SettingsIcon } from "./SettingsIcons";

export function SettingsSearch({ value, onChange, onEscape }: { value: string; onChange: (value: string) => void; onEscape: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const pointerFocus = useRef(false);
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape" && value) { event.stopPropagation(); event.preventDefault(); onEscape(); }
  };
  return <div className="settings-search" onPointerDown={(event) => { pointerFocus.current = true; event.currentTarget.classList.remove("is-keyboard-focused"); }}>
    <SettingsIcon name="search" size={16} />
    <input ref={input} type="text" role="searchbox" autoComplete="off" placeholder="Buscar ajustes..." aria-label="Buscar ajustes" value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={handleKeyDown} onFocus={(event) => { if (!pointerFocus.current && event.currentTarget.matches(":focus-visible")) event.currentTarget.parentElement?.classList.add("is-keyboard-focused"); }} onBlur={(event) => { event.currentTarget.parentElement?.classList.remove("is-keyboard-focused"); pointerFocus.current = false; }} />
    {value && <button className="settings-search-clear" type="button" aria-label="Limpiar búsqueda" onClick={() => { onChange(""); input.current?.focus(); }}><SettingsIcon name="close" size={14} /></button>}
  </div>;
}
