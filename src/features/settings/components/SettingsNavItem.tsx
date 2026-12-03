import type { KeyboardEvent } from "react";
import { SettingsIcon, type SettingsIconName } from "./SettingsIcons";
import type { SettingsTabId } from "../lib/navigation";

export function SettingsNavItem({ id, label, icon, selected, onSelect, onMove }: {
  id: SettingsTabId; label: string; icon: SettingsIconName; selected: boolean;
  onSelect: (id: SettingsTabId) => void; onMove: (event: KeyboardEvent<HTMLButtonElement>, id: SettingsTabId) => void;
}) {
  return <button className={`settings-nav-item${selected ? " is-selected" : ""}`} type="button" role="tab" id={`settings-tab-${id}`} aria-controls="settings-panel" aria-selected={selected} tabIndex={selected ? 0 : -1} onClick={() => onSelect(id)} onKeyDown={(event) => onMove(event, id)}>
    <SettingsIcon name={icon} size={16} selected={selected} />
    <span>{label}</span>
  </button>;
}
