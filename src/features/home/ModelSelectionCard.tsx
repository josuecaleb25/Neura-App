import type { CategoryId } from "../catalog/categoryCatalog";
import { visibleCategories } from "../models/integratedModels";
import { HomeIcon } from "./HomeIcon";

export function ModelSelectionGrid({ onOpenCategory }: { onOpenCategory: (id: CategoryId) => void }) {
  return <div className="neura-model-grid" aria-label="Categorías de identificación">
    {visibleCategories.map((category) => <button className="neura-model-card" key={category.id} type="button" onClick={() => onOpenCategory(category.id)} aria-label={`Explorar ${category.name}`}>
        <span className="neura-model-name">{category.name}</span>
        <span className="neura-model-card-bottom"><HomeIcon name={category.icon} size={24} /><HomeIcon name="arrow_outward" size={16} /></span>
      </button>)}
  </div>;
}
