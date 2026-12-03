import { SettingsIcon, type SettingsIconName } from "../components/SettingsIcons";

const shortcuts = [
  { name: "Mostrar u ocultar el sidebar", keys: ["Ctrl", "B"], icon: "sidebar" },
  { name: "Abrir configuración", keys: ["Ctrl", ","], icon: "settings" },
  { name: "Cerrar configuración", keys: ["Esc"], icon: "close" },
] satisfies { name: string; keys: string[]; icon: SettingsIconName }[];

export function ShortcutsTab() {
  return <div className="settings-tab-body settings-tab-shortcuts">
    <section className="shortcut-list" aria-label="Atajos de la aplicación">
      {shortcuts.map(({ name, keys, icon }) => <div className="shortcut-card" key={name}>
        <SettingsIcon name={icon} size={18} />
        <span className="shortcut-name">{name}</span>
        <span className="shortcut-keys" aria-label={keys.join(" + ")}>{keys.map((key) => <kbd key={key}>{key}</kbd>)}</span>
      </div>)}
    </section>
  </div>;
}
