import { BaseDirectory, exists, mkdir, readFile, readTextFile, remove, writeFile, writeTextFile } from "@tauri-apps/plugin-fs";
import type { SubcategoryId } from "../catalog/categoryCatalog";
import { runtime } from "../../platform/runtime";
import { deleteWebModel, listWebModels, readWebModelBlob, renameWebModel, saveWebModel } from "./webModelStorage";

export type CustomModel = {
  id: string;
  name: string;
  categoryId: "custom";
  subcategoryId: SubcategoryId;
  input: "image";
  origin: "imported";
  status: "available";
  modelPath: string;
  metadataPath: string;
  weightPaths: string[];
  labels: string[];
  createdAt: string;
};

const ROOT = "neura-models";
const INDEX = `${ROOT}/index.json`;
const options = { baseDir: BaseDirectory.AppData } as const;
const safeName = (name: string) => /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name) && !name.endsWith(".") && !name.includes("..") && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name);
export class ImportValidationError extends Error {
  constructor(message: string, readonly kind: "incomplete" | "incompatible") { super(message); }
}

export async function listCustomModels(): Promise<CustomModel[]> {
  const data: unknown = runtime.desktop ? await (async () => {
    if (!await exists(INDEX, options)) return [];
    return JSON.parse(await readTextFile(INDEX, options)) as unknown;
  })() : await listWebModels();
  if (!Array.isArray(data)) throw new Error("El registro de modelos personalizados está dañado.");
  if (data.some((item) => !item || typeof item !== "object" || typeof item.id !== "string" || !/^[a-f0-9-]{36}$/.test(item.id) || typeof item.name !== "string" || item.origin !== "imported" || item.categoryId !== "custom" || item.input !== "image" || !Array.isArray(item.labels) || !Array.isArray(item.weightPaths))) throw new Error("El registro de modelos personalizados contiene datos no válidos.");
  return data as CustomModel[];
}

async function saveIndex(models: readonly CustomModel[]) {
  await mkdir(ROOT, { ...options, recursive: true });
  await writeTextFile(INDEX, JSON.stringify(models), options);
}

export async function inspectImport(files: readonly File[]): Promise<{ labels: string[]; weightFiles: File[]; modelFile: File; metadataFile: File }> {
  if (files.some((file) => file.name.toLowerCase().endsWith(".zip"))) throw new ImportValidationError("Los ZIP todavía no se admiten. Selecciona los archivos extraídos del modelo.", "incompatible");
  if (new Set(files.map((file) => file.name.toLowerCase())).size !== files.length) throw new ImportValidationError("Hay archivos con nombres repetidos; selecciona un solo modelo a la vez.", "incompatible");
  const modelFile = files.find((file) => file.name === "model.json");
  const metadataFile = files.find((file) => file.name === "metadata.json");
  if (!modelFile || !metadataFile) throw new ImportValidationError("Faltan model.json o metadata.json.", "incomplete");
  if (!modelFile.size || !metadataFile.size || modelFile.size > 5_000_000 || metadataFile.size > 1_000_000) throw new ImportValidationError("model.json o metadata.json supera los límites o está vacío.", "incompatible");
  let model: unknown; let metadata: unknown;
  try { model = JSON.parse(await modelFile.text()); metadata = JSON.parse(await metadataFile.text()); }
  catch { throw new ImportValidationError("model.json o metadata.json no contiene JSON válido.", "incompatible"); }
  if (!model || typeof model !== "object" || !metadata || typeof metadata !== "object") throw new ImportValidationError("El modelo o sus metadatos no son válidos.", "incompatible");
  const topology = (model as { modelTopology?: unknown }).modelTopology;
  const manifests = (model as { weightsManifest?: unknown }).weightsManifest;
  const labels = (metadata as { labels?: unknown }).labels;
  const imageSize = (metadata as { imageSize?: unknown }).imageSize ?? 224;
  if (!topology || typeof topology !== "object" || !Array.isArray(manifests) || !Array.isArray(labels) || labels.length < 2 || labels.length > 100 || labels.some((label) => typeof label !== "string" || !label.trim()) || typeof imageSize !== "number" || !Number.isInteger(imageSize) || imageSize < 32 || imageSize > 1024) throw new ImportValidationError("El formato o las etiquetas de Teachable Machine no son compatibles.", "incompatible");
  const paths = manifests.flatMap((group: unknown) => {
    if (!group || typeof group !== "object" || !Array.isArray((group as { paths?: unknown }).paths)) throw new ImportValidationError("El manifiesto de pesos no es válido.", "incompatible");
    return (group as { paths: unknown[] }).paths;
  });
  if (!paths.length || paths.some((path: unknown) => typeof path !== "string" || !safeName(path))) throw new ImportValidationError("Las rutas de los pesos no son seguras o no son compatibles.", "incompatible");
  const unique = [...new Set(paths)] as string[];
  if (unique.length !== paths.length || new Set(unique.map((path) => path.toLowerCase())).size !== unique.length) throw new ImportValidationError("Hay rutas de pesos repetidas.", "incompatible");
  const weightFiles = unique.map((path) => files.find((file) => file.name === path));
  if (weightFiles.some((file) => !file)) throw new ImportValidationError("Faltan uno o más archivos de pesos indicados en model.json.", "incomplete");
  if (files.length !== weightFiles.length + 2) throw new ImportValidationError("Selecciona solamente los archivos de un modelo.", "incompatible");
  if (weightFiles.some((file) => file!.size === 0 || file!.size > 40_000_000) || files.reduce((total, file) => total + file.size, 0) > 100_000_000) throw new ImportValidationError("El modelo contiene archivos vacíos o supera los límites de tamaño.", "incompatible");
  return { labels: labels as string[], weightFiles: weightFiles as File[], modelFile, metadataFile };
}

export async function validateImport(files: readonly File[]) {
  const inspected = await inspectImport(files);
  const tf = await import("@tensorflow/tfjs");
  let loaded: import("@tensorflow/tfjs").LayersModel;
  try { loaded = await tf.loadLayersModel(tf.io.browserFiles([inspected.modelFile, ...inspected.weightFiles])); }
  catch { throw new ImportValidationError("La arquitectura o los pesos del modelo no son compatibles con TensorFlow.js.", "incompatible"); }
  try {
    const input = loaded.inputs[0]?.shape;
    const output = loaded.outputs[0]?.shape;
    const imageSize = (JSON.parse(await inspected.metadataFile.text()) as { imageSize?: number }).imageSize ?? 224;
    if (loaded.inputs.length !== 1 || loaded.outputs.length !== 1 || !input || input[1] !== imageSize || input[2] !== imageSize || input[3] !== 3 || !output || output[output.length - 1] !== inspected.labels.length) throw new ImportValidationError("La entrada o la salida del modelo no coincide con sus metadatos.", "incompatible");
  } finally { loaded.dispose(); }
  return inspected;
}

export async function importCustomModel(files: readonly File[], requestedName: string): Promise<CustomModel> {
  const { labels, weightFiles, modelFile, metadataFile } = await validateImport(files);
  const name = requestedName.trim();
  if (!name || name.length > 80) throw new Error("Escribe un nombre de hasta 80 caracteres.");
  const id = crypto.randomUUID();
  const dir = `${ROOT}/${id}`;
  const record: CustomModel = { id, name, categoryId: "custom", subcategoryId: `custom.${id}`, input: "image", origin: "imported", status: "available", modelPath: `${dir}/model.json`, metadataPath: `${dir}/metadata.json`, weightPaths: weightFiles.map((file) => `${dir}/${file.name}`), labels, createdAt: new Date().toISOString() };
  if (runtime.web) {
    await saveWebModel(record, modelFile, metadataFile, weightFiles);
    return record;
  }
  await mkdir(dir, { ...options, recursive: true });
  try {
    await writeFile(record.modelPath, new Uint8Array(await modelFile.arrayBuffer()), options);
    await writeFile(record.metadataPath, new Uint8Array(await metadataFile.arrayBuffer()), options);
    for (let index = 0; index < weightFiles.length; index++) await writeFile(record.weightPaths[index], new Uint8Array(await weightFiles[index].arrayBuffer()), options);
    await saveIndex([...(await listCustomModels()), record]);
    return record;
  } catch (error) {
    await remove(dir, { ...options, recursive: true }).catch(() => undefined);
    throw error;
  }
}

export async function renameCustomModel(id: string, name: string): Promise<CustomModel[]> {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 80) throw new Error("Escribe un nombre de hasta 80 caracteres.");
  const models = await listCustomModels();
  if (!models.some((model) => model.id === id)) throw new Error("El modelo ya no está disponible.");
  const updated = models.map((model) => model.id === id ? { ...model, name: trimmed } : model);
  if (runtime.desktop) await saveIndex(updated);
  else await renameWebModel(updated.find((model) => model.id === id)!);
  return updated;
}

export async function deleteCustomModel(id: string): Promise<CustomModel[]> {
  const models = await listCustomModels();
  const model = models.find((item) => item.id === id);
  if (!model) throw new Error("El modelo ya no está disponible.");
  const updated = models.filter((item) => item.id !== id);
  if (runtime.desktop) {
    await saveIndex(updated);
    await remove(`${ROOT}/${id}`, { ...options, recursive: true });
  } else await deleteWebModel(model);
  return updated;
}

export async function readCustomBlob(path: string): Promise<Blob> {
  if (!path.startsWith(`${ROOT}/`) || path.includes("..")) throw new Error("Ruta de modelo no válida.");
  return runtime.desktop ? new Blob([Uint8Array.from(await readFile(path, options))]) : readWebModelBlob(path);
}
