import { SettingsIcon } from "./SettingsIcons";

export function SettingsButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return <button className={`ardia-settings-button${active ? " is-active" : ""}`} type="button" aria-label="Abrir configuración" aria-haspopup="dialog" aria-expanded={active} title="Configuración" onClick={onClick}>
    <SettingsIcon name="settings" size={18} selected={active} />
  </button>;
}
