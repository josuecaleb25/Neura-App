import type { SettingsTabId } from "../lib/navigation";

const heading: Record<SettingsTabId, { title: string; description: string }> = {
  account: { title: "Cuenta", description: "Administra la cuenta de Neura App." },
  appearance: { title: "Apariencia", description: "Elige cómo se ve Neura App." },
  shortcuts: { title: "Atajos", description: "Consulta los comandos de teclado disponibles." },
  documentation: { title: "Documentación", description: "Información y guías de Neura App." },
};

export function SettingsHeader({ tab }: { tab: SettingsTabId }) {
  const content = heading[tab];
  return <header className="settings-content-header"><h1 id="settings-title">{content.title}</h1><p>{content.description}</p></header>;
}
