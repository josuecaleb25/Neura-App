import { HomeIcon } from "../home/HomeIcon";
import type { CatalogCategory } from "./categoryCatalog";
import type { CatalogSelection } from "../navigation/useViewNavigation";
import { selectableSubcategories } from "../models/integratedModels";

function SelectionSwitch({ checked }: { checked: boolean }) {
  return <span className={`neura-selection-switch${checked ? " is-checked" : ""}`} aria-hidden="true"><span /></span>;
}

export function SubcategorySelectionView({ category, selection, onStartSession }: { category: CatalogCategory; selection: CatalogSelection; onStartSession: () => void }) {
  const subcategories = selectableSubcategories(category);
  const count = subcategories.filter((subcategory) => selection.selectedIds.has(subcategory.id)).length;
  const total = subcategories.length;
  const allSelected = total > 0 && count === total;
  const columns = Math.min(total, 4);
  return <div className="neura-subcategory-view">
    <HomeIcon name={category.icon} size={32} />
    <h1>{category.name}</h1>
    <p>{category.id === "custom" ? category.description : "Selecciona lo que deseas identificar."}</p>
    {total > 0 ? <div className="neura-subcategory-options" style={{ maxWidth: columns * 150 + (columns - 1) * 10 }}>
      <div className="neura-subcategory-toolbar"><button type="button" className="neura-select-all-switch" role="switch" aria-checked={allSelected} aria-label={`Seleccionar todas, ${count} de ${total} seleccionadas`} onClick={selection.toggleAll}>
        <span>Seleccionar todas</span><SelectionSwitch checked={allSelected} />
      </button></div>
      <div className="neura-subcategory-grid" aria-label={`Subcategorías de ${category.name}`}>
        {subcategories.map((subcategory) => {
          const selected = selection.selectedIds.has(subcategory.id);
          return <button key={subcategory.id} className="neura-subcategory-card" type="button" aria-pressed={selected} onClick={() => selection.toggleSubcategory(subcategory.id)}>
            <span className="neura-subcategory-check" aria-hidden="true">{selected && <HomeIcon name="check" size={16} />}</span>
            <span className="neura-subcategory-card-content"><HomeIcon name={subcategory.icon} size={24} /><span>{subcategory.name}</span></span>
          </button>;
        })}
      </div>
      <div className="neura-subcategory-actions"><span>{count} de {total} seleccionadas</span><button className="neura-start-session" type="button" disabled={count === 0} onClick={onStartSession}>Comenzar sesión<HomeIcon name="arrow_forward" size={17} /></button></div>
    </div> : <div className="neura-custom-empty"><p>Aún no hay modelos personalizados.</p><div><button type="button" disabled>Importar modelo</button><button type="button" disabled>Mis modelos</button></div></div>}
  </div>;
}
