import { SettingsIcon } from "../components/SettingsIcons";

export function AccountTab() {
  return <div className="settings-tab-body settings-tab-account">
    <section className="account-state-card">
      <div className="account-avatar"><SettingsIcon name="account" size={22} /></div>
      <div><h2>Tu cuenta Neura</h2><p>El sistema de cuentas todavía no está disponible.</p></div>
      <span className="account-state-label">Sin sesión</span>
    </section>
    <p className="settings-footnote">Cuando las cuentas estén disponibles podrás gestionar aquí tus preferencias de Neura App.</p>
  </div>;
}
