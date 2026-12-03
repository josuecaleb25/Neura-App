import "material-symbols/rounded.css";

export type SettingsIconName = "account" | "appearance" | "keyboard" | "about" | "search" | "close" | "settings" | "sidebar";

const symbols: Record<SettingsIconName, string> = {
  account: "account_circle",
  appearance: "palette",
  keyboard: "keyboard",
  about: "info",
  search: "search",
  close: "close",
  settings: "settings",
  sidebar: "view_sidebar",
};

export function SettingsIcon({ name, size = 18, selected = false }: { name: SettingsIconName; size?: number; selected?: boolean }) {
  return <span
    className="settings-icon material-symbols-rounded"
    style={{ fontSize: `${size}px`, fontVariationSettings: `"FILL" ${selected ? 1 : 0}, "wght" 400, "GRAD" 0, "opsz" ${size}` }}
    aria-hidden="true"
  >{symbols[name]}</span>;
}
