import { SettingsIcon } from "../components/SettingsIcons";

export function DocumentationTab() {
  return <div className="settings-tab-body settings-documentation-empty">
    <div className="documentation-icon"><SettingsIcon name="documentation" size={21} /></div>
    <h2>Próximamente</h2>
    <p>La documentación oficial de Neura App todavía no está disponible.</p>
  </div>;
}
