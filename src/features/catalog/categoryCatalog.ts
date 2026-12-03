import type { HomeIconName } from "../home/HomeIcon";

type SubcategoryDefinition = { id: string; name: string; icon: HomeIconName; description?: string; modelId?: string; modelStatus?: "not-connected" | "available" };
type CategoryDefinition = { id: string; name: string; icon: HomeIconName; description: string; subcategories: readonly SubcategoryDefinition[] };

export const categoryCatalog = [
  { id: "technology", name: "Tecnología", icon: "smartphone", description: "Selecciona los ámbitos tecnológicos que necesites.", subcategories: [
    { id: "technology.devices", name: "Dispositivos", icon: "devices" },
    { id: "technology.components", name: "Componentes", icon: "memory" },
    { id: "technology.peripherals", name: "Periféricos", icon: "keyboard" },
    { id: "technology.accessories", name: "Accesorios", icon: "headphones" },
  ] },
  { id: "objects", name: "Objetos", icon: "deployed_code", description: "Elige los tipos de objetos para tu sesión.", subcategories: [
    { id: "objects.home", name: "Domésticos", icon: "home" },
    { id: "objects.kitchen", name: "Cocina", icon: "kitchen" },
    { id: "objects.tools", name: "Herramientas", icon: "construction" },
    { id: "objects.school", name: "Útiles escolares", icon: "school" },
  ] },
  { id: "materials", name: "Materiales", icon: "layers", description: "Selecciona los tipos de materiales que quieras identificar.", subcategories: [
    { id: "materials.common", name: "Materiales comunes", icon: "category" },
    { id: "materials.textiles", name: "Textiles", icon: "texture" },
    { id: "materials.construction", name: "Construcción", icon: "foundation" },
  ] },
  { id: "nature", name: "Naturaleza", icon: "eco", description: "Explora los futuros ámbitos de naturaleza.", subcategories: [
    { id: "nature.animals", name: "Animales", icon: "pets" },
    { id: "nature.plants", name: "Plantas", icon: "yard" },
    { id: "nature.produce", name: "Frutas y verduras", icon: "nutrition" },
  ] },
  { id: "transport", name: "Transporte", icon: "commute", description: "Selecciona los tipos de transporte que quieras identificar.", subcategories: [
    { id: "transport.land", name: "Terrestre", icon: "directions_car" },
    { id: "transport.air", name: "Aéreo", icon: "flight" },
    { id: "transport.water", name: "Acuático", icon: "directions_boat" },
    { id: "transport.rail", name: "Ferroviario", icon: "train" },
  ] },
  { id: "food", name: "Alimentos", icon: "restaurant", description: "Selecciona los tipos de alimentos que quieras identificar.", subcategories: [
    { id: "food.meals", name: "Comidas peruanas", icon: "dinner_dining" },
    { id: "food.drinks", name: "Bebidas", icon: "local_cafe" },
    { id: "food.desserts", name: "Postres", icon: "cake" },
    { id: "food.bakery", name: "Panadería", icon: "bakery_dining" },
  ] },
  { id: "custom", name: "Personalizado", icon: "tune", description: "Tus modelos propios aparecerán aquí cuando estén disponibles.", subcategories: [] },
] as const satisfies readonly CategoryDefinition[];

// Retired catalog entries remain addressable only for sessions created before the reorganization.
const legacyMaterialSubcategories = [
  { id: "materials.paper", name: "Papel y cartón", icon: "description" },
  { id: "materials.plastic", name: "Plásticos", icon: "recycling" },
  { id: "materials.metal", name: "Metales", icon: "hardware" },
  { id: "materials.glass", name: "Vidrio", icon: "glass_cup" },
  { id: "materials.wood", name: "Madera", icon: "carpenter" },
] as const satisfies readonly SubcategoryDefinition[];

export type CategoryId = (typeof categoryCatalog)[number]["id"];
export type SubcategoryId = (typeof categoryCatalog)[number]["subcategories"][number]["id"] | (typeof legacyMaterialSubcategories)[number]["id"] | `custom.${string}`;
export type CatalogCategory = (typeof categoryCatalog)[number];
export type CatalogSubcategory = CatalogCategory["subcategories"][number];

const allSubcategories = categoryCatalog.reduce<SubcategoryDefinition[]>((items, category) => {
  items.push(...category.subcategories);
  return items;
}, [...legacyMaterialSubcategories]);
export const categoryById = (id: CategoryId) => categoryCatalog.find((category) => category.id === id);
export const subcategoryById = (id: SubcategoryId) => allSubcategories.find((subcategory) => subcategory.id === id);
export const subcategoriesForSession = (category: CatalogCategory, ids: readonly SubcategoryId[]) =>
  [...category.subcategories, ...(category.id === "materials" ? legacyMaterialSubcategories : [])].filter((subcategory) => ids.some((id) => id === subcategory.id));
