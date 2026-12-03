import { HomeIcon } from "../home/HomeIcon";
import type { IdentificationSession } from "./sessionTypes";
import type { SplitGroup } from "../navigation/useSplitWorkspace";
import type { SessionDragApi } from "./useSessionDrag";
import "./sessions.css";

function SessionRow({ session, selected, menuOpen, drag, onSelect, onOpenMenu }: { session: IdentificationSession; selected: boolean; menuOpen: boolean; drag: SessionDragApi; onSelect: () => void; onOpenMenu: (button: HTMLButtonElement) => void }) {
  return <div className={`neura-session-row${menuOpen ? " is-menu-open" : ""}${drag.visual?.sourceId === session.id ? " is-drag-source" : ""}${drag.visual?.target?.kind === "row" && drag.visual.target.sessionId === session.id ? " is-drag-target" : ""}`} data-session-id={session.id}>
    <button className="neura-sidebar-row neura-session-select" type="button" aria-current={selected ? "page" : undefined} onPointerDown={(event) => drag.onPointerDown(event, session.id)} onClick={(event) => { if (drag.consumeClick(session.id)) { event.preventDefault(); return; } onSelect(); }} title={session.name}>
      <span className="neura-sidebar-row-label">{session.name}</span>
      {session.pinned && <span className="neura-session-pin" aria-label="Fijada"><HomeIcon name="keep" size={14} /></span>}
    </button>
    <button className="neura-session-more" type="button" aria-label={`Opciones de ${session.name}`} aria-haspopup="menu" aria-expanded={menuOpen} title="Opciones de sesión" onClick={(event) => onOpenMenu(event.currentTarget)}><HomeIcon name="more_horiz" size={20} /></button>
  </div>;
}

export function SessionList({ sessions, activeId, menuSessionId, groups, activeGroupId, activePaneId, drag, onSelect, onOpenMenu, onActivatePane }: { sessions: IdentificationSession[]; activeId: string | null; menuSessionId: string | null; groups: SplitGroup[]; activeGroupId: string | null; activePaneId: string; drag: SessionDragApi; onSelect: (id: string) => void; onOpenMenu: (id: string, button: HTMLButtonElement) => void; onActivatePane: (groupId: string, paneId: string) => void }) {
  const visible = sessions.filter((session) => !session.archived);
  const grouped = new Set(groups.flatMap((group) => group.sessions).filter((id): id is string => id !== null));
  const pinned = visible.filter((session) => session.pinned && !grouped.has(session.id));
  const regular = visible.filter((session) => !session.pinned && !grouped.has(session.id));
  const rows = (items: IdentificationSession[]) => items.map((session) => <SessionRow key={session.id} session={session} selected={activeId === session.id} menuOpen={menuSessionId === session.id} drag={drag} onSelect={() => onSelect(session.id)} onOpenMenu={(button) => onOpenMenu(session.id, button)} />);
  const groupRows = groups.map((group) => {
    const anchor = visible.find((session) => session.id === group.anchorSessionId && group.sessions.includes(session.id)) ?? visible.find((session) => group.sessions.includes(session.id));
    return { group, anchor };
  });
  const splitRow = (group: SplitGroup) => <div key={group.id} className={"neura-split-sidebar-row" + (activeGroupId === group.id ? " is-active" : "")} aria-label="Vista dividida">
    {group.panes.map((paneId, index) => {
      const session = visible.find((item) => item.id === group.sessions[index]);
      const focused = activeGroupId === group.id && activePaneId === paneId;
      return <div key={paneId} className={"neura-split-sidebar-slot" + (focused ? " is-focused" : "") + (menuSessionId === session?.id ? " is-menu-open" : "") + (session && drag.visual?.sourceId === session.id ? " is-drag-source" : "")} data-session-id={session?.id}>
        <button type="button" className="neura-split-sidebar-select" aria-current={focused ? "page" : undefined} title={session?.name ?? "Nueva sesión"} onPointerDown={session ? (event) => drag.onPointerDown(event, session.id) : undefined} onClick={(event) => { if (session && drag.consumeClick(session.id)) { event.preventDefault(); return; } session ? onSelect(session.id) : onActivatePane(group.id, paneId); }}>
          <span>{session?.name ?? "Nueva sesión"}</span>
        </button>
        {session && <button type="button" className="neura-split-sidebar-more" aria-label={"Opciones de " + session.name} aria-haspopup="menu" aria-expanded={menuSessionId === session.id} title="Opciones de sesión" onClick={(event) => onOpenMenu(session.id, event.currentTarget)}><HomeIcon name="more_horiz" size={16} /></button>}
      </div>;
    })}
  </div>;
  const sectionRows = (pinnedSection: boolean) => visible.flatMap((session) => {
    const match = groupRows.find(({ group }) => group.sessions.includes(session.id));
    if (match) return match.anchor?.id === session.id && session.pinned === pinnedSection ? [splitRow(match.group)] : [];
    return session.pinned === pinnedSection ? rows([session]) : [];
  });
  return <section className="neura-sidebar-recent" aria-label="Sesiones recientes">
    <h2>Sesiones</h2>
    <div className="neura-sidebar-history">
      {visible.length === 0 && groups.length === 0 && <p>Sin sesiones recientes</p>}
      {(pinned.length > 0 || groupRows.some(({ anchor }) => anchor?.pinned)) && <div className="neura-session-group"><h3>Fijadas</h3>{sectionRows(true)}</div>}
      {(regular.length > 0 || groupRows.some(({ anchor }) => anchor && !anchor.pinned)) && <div className="neura-session-group">{sectionRows(false)}</div>}
      {groupRows.some(({ anchor }) => !anchor) && <div className="neura-session-group">{groupRows.filter(({ anchor }) => !anchor).map(({ group }) => splitRow(group))}</div>}
    </div>
  </section>;
}
