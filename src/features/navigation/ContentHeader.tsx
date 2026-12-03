import { categoryById } from "../catalog/categoryCatalog";
import { HomeIcon } from "../home/HomeIcon";
import { SessionHeader } from "../sessions/SessionHeader";
import type { IdentificationSession } from "../sessions/sessionTypes";
import type { CustomModel } from "../models/customModelStore";
import type { ViewEntry } from "./useViewNavigation";
import type { ReactNode } from "react";

export function ContentHeader({ view, session, customModels, left, canBack, canForward, onBack, onForward, actions }: {
  view: ViewEntry; session: IdentificationSession | null; customModels: readonly CustomModel[];
  left: number;
  canBack: boolean; canForward: boolean; onBack: () => void; onForward: () => void;
  actions?: ReactNode;
}) {
  const title = view.kind === "category" ? categoryById(view.categoryId)?.name ?? "Categoría" : "Inicio";
  return <header className="neura-content-header" style={{ left }}>
    <button className="neura-nav-button" type="button" disabled={!canBack} aria-label="Retroceder" title="Retroceder" onClick={onBack}><HomeIcon name="keyboard_arrow_left" size={24} /></button>
    <button className="neura-nav-button" type="button" disabled={!canForward} aria-label="Avanzar" title="Avanzar" onClick={onForward}><HomeIcon name="keyboard_arrow_right" size={24} /></button>
    {session ? <SessionHeader key={session.id} session={session} customModels={customModels} /> : <span className="neura-content-title" title={title}>{title}</span>}
    {actions}
  </header>;
}
