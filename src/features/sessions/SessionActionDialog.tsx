import { useState } from "react";
import type { IdentificationSession } from "./sessionTypes";

export function SessionActionDialog({ action, session, onClose, onRename, onDelete }: { action: "rename" | "delete"; session: IdentificationSession; onClose: () => void; onRename: (name: string) => void; onDelete: () => void }) {
  const [name, setName] = useState(session.name);
  if (action === "rename") return <form className="neura-session-action-form" onSubmit={(event) => { event.preventDefault(); if (!name.trim()) return; onRename(name); }}>
    <h2>Renombrar sesión</h2>
    <input data-initial-focus aria-label="Nombre de la sesión" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} />
    <div className="neura-session-dialog-actions"><button type="button" onClick={onClose}>Cancelar</button><button type="submit" disabled={!name.trim()}>Guardar</button></div>
  </form>;
  return <div className="neura-session-action-form">
    <h2>Eliminar sesión</h2>
    <p>¿Eliminar «{session.name}»? Esta acción no se puede deshacer.</p>
    <div className="neura-session-dialog-actions"><button data-initial-focus type="button" onClick={onClose}>Cancelar</button><button className="is-destructive" type="button" onClick={onDelete}>Eliminar</button></div>
  </div>;
}
