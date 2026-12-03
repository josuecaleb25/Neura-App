import { useRef, useState, type KeyboardEvent } from "react";
import { HomeIcon } from "../home/HomeIcon";
import type { IdentificationSession } from "./sessionTypes";
import { categoryById } from "../catalog/categoryCatalog";

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();

export function SessionSearchModal({ sessions, activeId, onClose, onSelect }: { sessions: IdentificationSession[]; activeId: string | null; onClose: () => void; onSelect: (session: IdentificationSession) => void }) {
  const [query, setQuery] = useState("");
  const [inputFocused, setInputFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const results = sessions.filter((session) => normalize(session.name).includes(normalize(query.trim())));
  const available = results.filter((session) => !session.archived);
  const archived = results.filter((session) => session.archived);
  const nameCounts = new Map<string, number>();
  for (const session of results) nameCounts.set(normalize(session.name), (nameCounts.get(normalize(session.name)) ?? 0) + 1);
  const resultsRef = useRef<HTMLDivElement>(null);
  const firstResult = () => resultsRef.current?.querySelector<HTMLButtonElement>("button");
  const moveResult = (event: KeyboardEvent<HTMLButtonElement>) => {
    const buttons = Array.from(resultsRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const index = buttons.indexOf(event.currentTarget);
    const next = event.key === "ArrowDown" ? Math.min(index + 1, buttons.length - 1) : event.key === "ArrowUp" ? index - 1 : -1;
    if (next < 0) {
      if (event.key === "ArrowUp") { event.preventDefault(); inputRef.current?.focus(); }
      return;
    }
    event.preventDefault();
    buttons[next]?.focus();
  };
  const today = new Date();
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  const headingFor = (session: IdentificationSession) => {
    const date = new Date(session.createdAt).toDateString();
    return date === today.toDateString() ? "Hoy" : date === yesterday.toDateString() ? "Ayer" : "Anteriores";
  };
  const temporalGroups = ["Hoy", "Ayer", "Anteriores"].map((heading) => ({ heading, items: available.filter((session) => headingFor(session) === heading) })).filter((group) => group.items.length > 0);
  const groups = temporalGroups.length > 1 || available.length > 3 ? temporalGroups : available.length ? [{ heading: "", items: available }] : [];
  const rows = (items: IdentificationSession[]) => items.map((session) => {
    const duplicate = (nameCounts.get(normalize(session.name)) ?? 0) > 1;
    const category = session.categoryIds.map((id) => categoryById(id)?.name).filter(Boolean).join(", ");
    const when = new Date(session.createdAt).toLocaleString("es-PE", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const secondary = session.archived ? `Archivada · restaurar${duplicate ? ` · ${when}` : ""}` : duplicate ? `${category} · ${when}` : null;
    return <button className="neura-search-result" key={session.id} type="button" aria-current={activeId === session.id ? "page" : undefined} onClick={() => onSelect(session)} onKeyDown={moveResult}>
      <HomeIcon name="document_scanner" size={17} /><span className="neura-search-result-text"><span>{session.name}</span>{secondary && <small>{secondary}</small>}</span>
      <HomeIcon name="keyboard_arrow_right" size={18} />
    </button>;
  });
  return <>
    <div className={`neura-session-search${inputFocused ? " is-input-focused" : ""}`}>
      <HomeIcon name="search" size={20} />
      <input ref={inputRef} data-initial-focus type="search" autoComplete="off" aria-label="Buscar sesiones" placeholder="Buscar sesiones..." value={query} onFocus={() => setInputFocused(true)} onBlur={() => setInputFocused(false)} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => {
        if (event.key === "ArrowDown") { event.preventDefault(); firstResult()?.focus(); }
        else if (event.key === "Enter" && firstResult()) { event.preventDefault(); firstResult()?.click(); }
      }} />
      <button type="button" aria-label="Cerrar buscador" title="Cerrar" onClick={onClose}><HomeIcon name="close" size={14} /></button>
    </div>
    <div className="neura-session-search-results" ref={resultsRef}>
      {sessions.length === 0 ? <div className="neura-search-empty"><HomeIcon name="search" size={18} /><span>No tienes sesiones todavía.</span></div> : results.length === 0 ? <div className="neura-search-empty"><HomeIcon name="search" size={18} /><span>No se encontraron sesiones.</span></div> : <>
        {groups.map((group) => <section key={group.heading || "recent"} className="neura-search-group">{group.heading && <h2>{group.heading}</h2>}{rows(group.items)}</section>)}
        {archived.length > 0 && <section className="neura-search-group"><h2>Archivadas</h2>{rows(archived)}</section>}
      </>}
    </div>
  </>;
}
