const shortcuts = [
  { name: "Mostrar u ocultar el sidebar", keys: ["Ctrl", "B"] },
  { name: "Abrir configuración", keys: ["Ctrl", ","] },
  { name: "Cerrar configuración", keys: ["Esc"] },
];

export function ShortcutsTab() {
  return <div className="settings-tab-body settings-tab-shortcuts">
    <section className="shortcut-group"><h2>Aplicación</h2>
      {shortcuts.map(({ name, keys }) => <div className="shortcut-row" key={name}><span>{name}</span><span className="shortcut-keys" aria-label={keys.join(" + ")}>{keys.map((key) => <kbd key={key}>{key}</kbd>)}</span></div>)}
    </section>
  </div>;
}
