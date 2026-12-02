import type { SettingsIconName } from "../components/SettingsIcons";

export type SettingsTabId = "account" | "appearance" | "shortcuts" | "documentation";
export const SETTINGS_TABS: { id: SettingsTabId; label: string; group: "Cuenta" | "Interfaz" | "Ayuda"; icon: SettingsIconName; keywords: string }[] = [
  { id: "account", label: "Cuenta", group: "Cuenta", icon: "account", keywords: "sesión usuario perfil iniciar cuentas disponible" },
  { id: "appearance", label: "Apariencia", group: "Interfaz", icon: "appearance", keywords: "tema claro oscuro color visual modo" },
  { id: "shortcuts", label: "Atajos", group: "Interfaz", icon: "keyboard", keywords: "teclado sidebar barra lateral configuración cerrar escape ctrl+b ctrl+," },
  { id: "documentation", label: "Documentación", group: "Ayuda", icon: "documentation", keywords: "ayuda manual guía documentación oficial" },
];

export function filterSettingsTabs(query: string) {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return SETTINGS_TABS;
  return SETTINGS_TABS.filter(({ label, group, keywords }) => `${label} ${group} ${keywords}`.toLocaleLowerCase().includes(normalized));
}
