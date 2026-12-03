import { SettingsIcon } from "./SettingsIcons";

export function SettingsButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return <button className={`ardia-settings-button neura-sidebar-row${active ? " is-active" : ""}`} type="button" aria-label="Abrir configuración" aria-haspopup="dialog" aria-expanded={active} title="Configuración" onClick={onClick}>
    <span className="neura-sidebar-row-icon"><SettingsIcon name="settings" size={18} selected={active} /></span>
    <span className="neura-sidebar-row-label">Configuración</span>
  </button>;
}
