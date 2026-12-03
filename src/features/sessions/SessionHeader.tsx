import { useEffect, useId, useRef, useState } from "react";
import { categoryCatalog, subcategoriesForSession } from "../catalog/categoryCatalog";
import { integratedModelFor } from "../models/integratedModels";
import { HomeIcon } from "../home/HomeIcon";
import { sessionHasMultipleCategories, type IdentificationSession } from "./sessionTypes";
import type { CustomModel } from "../models/customModelStore";

export function SessionHeader({ session, customModels }: { session: IdentificationSession; customModels: readonly CustomModel[] }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!wrapper.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      wrapper.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    return () => { document.removeEventListener("pointerdown", outside, true); document.removeEventListener("keydown", escape, true); };
  }, [open]);
  const groups = categoryCatalog.map((category) => ({ category, items: subcategoriesForSession(category, session.subcategoryIds) })).filter((group) => group.items.length > 0);
  const personal = (session.modelIds ?? []).map((id) => customModels.find((model) => model.id === id)).filter((model): model is CustomModel => !!model);
  const missing = session.subcategoryIds.some((id) => !id.startsWith("custom.") && !integratedModelFor(id)) || (session.modelIds ?? []).some((id) => !customModels.some((model) => model.id === id));
  const legacyMultiple = sessionHasMultipleCategories(session);
  const cardRect = wrapper.current?.closest(".ardia-content-card")?.getBoundingClientRect();
  const anchorRect = wrapper.current?.getBoundingClientRect();
  const menuWidth = Math.min(250, Math.max(0, (cardRect?.width ?? 280) - 16));
  const menuLeft = cardRect && anchorRect ? Math.max(cardRect.left + 8 - anchorRect.left, Math.min(0, cardRect.right - 8 - anchorRect.left - menuWidth)) : 0;
  return <div className="neura-session-header" ref={wrapper}>
    <button type="button" className="neura-session-header-button" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => setOpen((value) => !value)} title="Ver subcategorías de la sesión"><span>{session.name}</span><HomeIcon name="keyboard_arrow_down" size={18} /></button>
    {open && <div id={menuId} className="neura-session-selection-popover" role="region" aria-label="Subcategorías de esta sesión" style={{ left: menuLeft, width: menuWidth, maxHeight: Math.max(0, Math.min(380, (cardRect?.height ?? 420) - 50)) }}>
      <h2>Subcategorías de esta sesión</h2>
      {legacyMultiple && <p className="neura-session-legacy-note">Sesión anterior con varias categorías</p>}
      {groups.map(({ category, items }) => <section key={category.id}>
        {legacyMultiple && <h3>{category.name}</h3>}
        <div role="list">{items.map((item) => <div className="neura-session-selection-row" role="listitem" key={item.id} aria-label={`${item.name}, seleccionada`}><HomeIcon name={item.icon} size={17} /><span>{item.name}</span><HomeIcon name="check" size={16} /></div>)}</div>
      </section>)}
      {personal.length > 0 && <section><div role="list">{personal.map((model) => <div className="neura-session-selection-row" role="listitem" key={model.id}><HomeIcon name="image" size={17} /><span>{model.name}</span><HomeIcon name="check" size={16} /></div>)}</div></section>}
      {groups.length === 0 && personal.length === 0 && <p className="neura-session-legacy-note">{session.modelIds?.length ? "El modelo personalizado ya no está disponible." : "Sin subcategorías registradas."}</p>}
      {missing && <p className="neura-session-model-status">Algunos modelos de esta sesión no están disponibles.</p>}
    </div>}
  </div>;
}
