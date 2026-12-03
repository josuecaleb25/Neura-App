import type { SettingsTabId } from "../lib/navigation";
import { SettingsHeader } from "./SettingsHeader";
import { AccountTab } from "../tabs/AccountTab";
import { AppearanceTab } from "../tabs/AppearanceTab";
import { ShortcutsTab } from "../tabs/ShortcutsTab";
import { AboutTab } from "../tabs/AboutTab";

export function SettingsPanel({ tab }: { tab: SettingsTabId }) {
  return <section className="settings-panel" id="settings-panel" role="tabpanel" aria-labelledby={`settings-tab-${tab}`} key={tab}>
    <SettingsHeader tab={tab} />
    <div className={`settings-panel-scroll${tab === "about" ? " is-about" : ""}`}>
      {tab === "account" && <AccountTab />}
      {tab === "appearance" && <AppearanceTab />}
      {tab === "shortcuts" && <ShortcutsTab />}
      {tab === "about" && <AboutTab />}
    </div>
  </section>;
}
