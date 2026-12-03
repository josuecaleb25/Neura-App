import { categoryCatalog, type CatalogCategory, type SubcategoryId } from "../catalog/categoryCatalog";

export type IntegratedModel = {
  id: string;
  name: string;
  categoryId: CatalogCategory["id"];
  subcategoryId: SubcategoryId;
  input: "image";
  origin: "teachable-machine";
  status: "bundled";
  modelPath: string;
  metadataPath: string;
  weightPaths: readonly string[];
};

const bundled = (id: string, categoryId: IntegratedModel["categoryId"], subcategoryId: SubcategoryId, name: string, directory: string): IntegratedModel => ({
  id, name, categoryId, subcategoryId, input: "image", origin: "teachable-machine", status: "bundled",
  modelPath: `models/${directory}/model.json`, metadataPath: `models/${directory}/metadata.json`, weightPaths: [`models/${directory}/weights.bin`],
});

// Explicit build-time manifest. Labels always come from each metadata.json at load time.
export const integratedModels: readonly IntegratedModel[] = [
  bundled("tm.technology.devices", "technology", "technology.devices", "Dispositivos", "tecnologia/dispositivos"),
  bundled("tm.technology.components", "technology", "technology.components", "Componentes", "tecnologia/componentes"),
  bundled("tm.technology.peripherals", "technology", "technology.peripherals", "Periféricos", "tecnologia/perifericos"),
  bundled("tm.technology.accessories", "technology", "technology.accessories", "Accesorios", "tecnologia/accesorios"),
  bundled("tm.objects.home", "objects", "objects.home", "Domésticos", "objetos/domesticos"),
  bundled("tm.objects.kitchen", "objects", "objects.kitchen", "Cocina", "objetos/cocina"),
  bundled("tm.objects.tools", "objects", "objects.tools", "Herramientas", "objetos/herramientas"),
  bundled("tm.objects.school", "objects", "objects.school", "Útiles escolares", "objetos/utiles-escolares"),
  bundled("tm.materials.common", "materials", "materials.common", "Materiales comunes", "materiales/materiales-comunes"),
  bundled("tm.materials.textiles", "materials", "materials.textiles", "Textiles", "materiales/textiles"),
  bundled("tm.materials.construction", "materials", "materials.construction", "Construcción", "materiales/construccion"),
  bundled("tm.nature.animals", "nature", "nature.animals", "Animales", "naturaleza/animales"),
  bundled("tm.food.meals", "food", "food.meals", "Comidas peruanas", "alimentos/comidas-peruanas"),
];

export const integratedModelFor = (subcategoryId: SubcategoryId) => integratedModels.find((model) => model.subcategoryId === subcategoryId);
export const selectableSubcategories = (category: CatalogCategory) => category.subcategories.filter((item) => !!integratedModelFor(item.id));
export const visibleCategories = categoryCatalog.filter((category) => category.id === "custom" || selectableSubcategories(category).length > 0);
export const bundledUrl = (path: string) => new URL(`${import.meta.env.BASE_URL}${path}`, document.baseURI).href;
