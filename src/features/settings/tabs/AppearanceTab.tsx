import { AppearanceControl } from "../components/SettingsControls";

export function AppearanceTab() {
  return <div className="settings-tab-body settings-tab-appearance">
    <AppearanceControl />
    <div className="appearance-note"><span className="appearance-note-dot" /><span>La apariencia se guarda en este dispositivo.</span></div>
  </div>;
}
