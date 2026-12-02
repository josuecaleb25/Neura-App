import "material-symbols/rounded.css";

export type SettingsIconName = "account" | "appearance" | "keyboard" | "documentation" | "search" | "close" | "settings" | "lightMode" | "darkMode";

const symbols: Record<SettingsIconName, string> = {
  account: "account_circle",
  appearance: "palette",
  keyboard: "keyboard",
  documentation: "menu_book",
  search: "search",
  close: "close",
  settings: "settings",
  lightMode: "light_mode",
  darkMode: "dark_mode",
};

export function SettingsIcon({ name, size = 18, selected = false }: { name: SettingsIconName; size?: number; selected?: boolean }) {
  return <span
    className="settings-icon material-symbols-rounded"
    style={{ fontSize: `${size}px`, fontVariationSettings: `"FILL" ${selected ? 1 : 0}, "wght" 400, "GRAD" 0, "opsz" ${size}` }}
    aria-hidden="true"
  >{symbols[name]}</span>;
}
