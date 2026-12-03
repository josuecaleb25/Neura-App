import type { KeyboardEvent } from "react";
import { filterSettingsTabs, SETTINGS_TABS, type SettingsTabId } from "../lib/navigation";
import { SettingsNavItem } from "./SettingsNavItem";
import { SettingsSearch } from "./SettingsSearch";
import { SettingsIcon } from "./SettingsIcons";

export function SettingsSidebar({ active, onSelect, query, onQueryChange, onClearSearch }: {
  active: SettingsTabId; onSelect: (id: SettingsTabId) => void; query: string; onQueryChange: (value: string) => void; onClearSearch: () => void;
}) {
  const visible = filterSettingsTabs(query);
  const handleMove = (event: KeyboardEvent<HTMLButtonElement>, id: SettingsTabId) => {
    const index = visible.findIndex((item) => item.id === id);
    let next = -1;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (index + 1) % visible.length;
    if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (index - 1 + visible.length) % visible.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = visible.length - 1;
    if (next >= 0) {
      event.preventDefault();
      onSelect(visible[next]!.id);
      requestAnimationFrame(() => document.getElementById(`settings-tab-${visible[next]!.id}`)?.focus());
    }
  };

  return <aside className="settings-sidebar">
    <SettingsSearch value={query} onChange={onQueryChange} onEscape={onClearSearch} />
    {query && <span className="settings-sr-only" role="status" aria-live="polite">{visible.length ? `${visible.length} apartados encontrados` : "No se encontraron ajustes"}</span>}
    <nav key={query.trim().toLocaleLowerCase()} className="settings-navigation" aria-label="Apartados de configuración" role="tablist" aria-orientation="vertical">
      {visible.length === 0 ? <div className="settings-nav-empty"><SettingsIcon name="search" size={16} /><span>Sin resultados</span></div> : SETTINGS_TABS.map((item, index) => {
        if (!visible.some((entry) => entry.id === item.id)) return null;
        const firstInGroup = index === 0 || SETTINGS_TABS[index - 1]?.group !== item.group || !visible.some((entry) => entry.group === item.group && SETTINGS_TABS.indexOf(entry) < index);
        return <div className={`settings-nav-entry${firstInGroup ? " is-group-start" : ""}`} key={item.id}>
          {firstInGroup && <h3 className="settings-group-label">{item.group}</h3>}
          <SettingsNavItem {...item} selected={active === item.id} onSelect={onSelect} onMove={handleMove} />
        </div>;
      })}
    </nav>
  </aside>;
}
