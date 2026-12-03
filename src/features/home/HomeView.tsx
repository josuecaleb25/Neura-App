import { categoryById } from "../catalog/categoryCatalog";
import { SubcategorySelectionView } from "../catalog/SubcategorySelectionView";
import type { CatalogSelection } from "../navigation/useViewNavigation";
import { ModelSelectionGrid } from "./ModelSelectionCard";
import { NeuraLogo } from "./NeuraLogo";
import { CustomHub } from "../models/CustomHub";
import type { CustomModel } from "../models/customModelStore";
import "./home.css";
import "../catalog/catalog.css";

export function HomeView({ selection, onStartSession, customModels, customModelsError, onImportModel, onRenameModel, onDeleteModel, onUseModel }: { selection: CatalogSelection; onStartSession: () => void; customModels: readonly CustomModel[]; customModelsError: string; onImportModel: (files: readonly File[], name: string) => Promise<CustomModel>; onRenameModel: (id: string, name: string) => Promise<void>; onDeleteModel: (id: string) => Promise<void>; onUseModel: (id: string) => void }) {
  const category = selection.categoryId ? categoryById(selection.categoryId) : null;
  return <div className="neura-home">
    <div className="neura-home-content">
      {category?.id === "custom" ? <CustomHub models={customModels} registryError={customModelsError} onImport={onImportModel} onRename={onRenameModel} onDelete={onDeleteModel} onUse={onUseModel} /> : category ? <SubcategorySelectionView category={category} selection={selection} onStartSession={onStartSession} /> : <>
        <NeuraLogo />
        <h1>¿Qué quieres identificar hoy?</h1>
        <p>Selecciona una categoría para comenzar.</p>
        <ModelSelectionGrid onOpenCategory={selection.openCategory} />
      </>}
    </div>
  </div>;
}
