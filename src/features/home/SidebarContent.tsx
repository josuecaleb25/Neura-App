import { SettingsButton } from "../settings/components/SettingsButton";
import { SessionList } from "../sessions/SessionList";
import type { IdentificationSession } from "../sessions/sessionTypes";
import type { SplitGroup } from "../navigation/useSplitWorkspace";
import type { SessionDragApi } from "../sessions/useSessionDrag";
import { HomeIcon } from "./HomeIcon";
import "./home.css";

export function SidebarContent({ sessions, activeId, menuSessionId, groups, activeGroupId, activePaneId, drag, settingsOpen, onShowHome, onSearch, onSelectSession, onOpenMenu, onActivatePane, onOpenSettings }: {
  sessions: IdentificationSession[]; activeId: string | null; menuSessionId: string | null; groups: SplitGroup[]; activeGroupId: string | null; activePaneId: string; settingsOpen: boolean;
  drag: SessionDragApi;
  onShowHome: () => void; onSearch: (button: HTMLButtonElement) => void; onSelectSession: (id: string) => void;
  onOpenMenu: (id: string, button: HTMLButtonElement) => void; onActivatePane: (groupId: string, paneId: string) => void; onOpenSettings: () => void;
}) {
  return <div className="neura-sidebar-content">
    <div className="neura-sidebar-brand">Neura</div>
    <nav className="neura-sidebar-actions" aria-label="Sesiones">
      <button className="neura-sidebar-row" type="button" onClick={onShowHome}><span className="neura-sidebar-row-icon"><HomeIcon name="add" size={18} /></span><span className="neura-sidebar-row-label">Nueva sesión</span></button>
      <button className="neura-sidebar-row" type="button" onClick={(event) => onSearch(event.currentTarget)}><span className="neura-sidebar-row-icon"><HomeIcon name="search" size={18} /></span><span className="neura-sidebar-row-label">Buscar sesiones</span></button>
    </nav>
    <SessionList sessions={sessions} activeId={activeId} menuSessionId={menuSessionId} groups={groups} activeGroupId={activeGroupId} activePaneId={activePaneId} drag={drag} onSelect={onSelectSession} onOpenMenu={onOpenMenu} onActivatePane={onActivatePane} />
    <div className="neura-sidebar-footer"><SettingsButton active={settingsOpen} onClick={onOpenSettings} /></div>
  </div>;
}
