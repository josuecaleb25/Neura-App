import type { SettingsTabId } from "../lib/navigation";

const heading: Record<SettingsTabId, { title: string; description: string }> = {
  account: { title: "Cuenta", description: "" },
  appearance: { title: "Apariencia", description: "Personaliza la apariencia de la aplicación." },
  shortcuts: { title: "Atajos", description: "Consulta los comandos de teclado disponibles." },
  about: { title: "Acerca de", description: "Información sobre Neura." },
};

export function SettingsHeader({ tab }: { tab: SettingsTabId }) {
  const content = heading[tab];
  return <header className="settings-content-header"><h1 id="settings-title">{content.title}</h1>{content.description && <p>{content.description}</p>}</header>;
}
