import type { CustomModel } from "./customModelStore";

type StoredFile = { path: string; modelId: string; blob: Blob };
const DB_NAME = "neura-custom-models";
const DB_VERSION = 1;

function storageError(error: unknown): Error {
  if (error instanceof DOMException) {
    if (error.name === "QuotaExceededError") return new Error("No hay espacio suficiente en el almacenamiento del navegador.");
    if (error.name === "SecurityError" || error.name === "NotAllowedError") return new Error("El navegador no permite almacenar modelos en este origen.");
    if (error.name === "InvalidStateError") return new Error("El almacenamiento del navegador no está disponible en este momento.");
  }
  return error instanceof Error ? error : new Error("No se pudo acceder al almacenamiento del navegador.");
}

function openDatabase(): Promise<IDBDatabase> {
  if (!("indexedDB" in globalThis)) return Promise.reject(new Error("Este navegador no ofrece IndexedDB para guardar modelos."));
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest;
    let blocked = false;
    try { request = indexedDB.open(DB_NAME, DB_VERSION); }
    catch (error) { reject(storageError(error)); return; }
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("models")) database.createObjectStore("models", { keyPath: "id" });
      if (!database.objectStoreNames.contains("files")) database.createObjectStore("files", { keyPath: "path" });
    };
    request.onsuccess = () => { if (blocked) request.result.close(); else resolve(request.result); };
    request.onerror = () => reject(storageError(request.error));
    request.onblocked = () => { blocked = true; reject(new Error("Cierra otras pestañas de Neura para actualizar el almacenamiento de modelos.")); };
  });
}

function resultOf<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(storageError(request.error));
  });
}

function complete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(storageError(transaction.error));
    transaction.onerror = () => reject(storageError(transaction.error));
  });
}

export async function listWebModels(): Promise<CustomModel[]> {
  const database = await openDatabase();
  try { return await resultOf(database.transaction("models", "readonly").objectStore("models").getAll()) as CustomModel[]; }
  finally { database.close(); }
}

export async function saveWebModel(record: CustomModel, model: File, metadata: File, weights: readonly File[]): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(["models", "files"], "readwrite");
    const done = complete(transaction);
    try {
      transaction.objectStore("models").add(record);
      const files = transaction.objectStore("files");
      const entries: StoredFile[] = [
        { path: record.modelPath, modelId: record.id, blob: model },
        { path: record.metadataPath, modelId: record.id, blob: metadata },
        ...weights.map((blob, index) => ({ path: record.weightPaths[index], modelId: record.id, blob })),
      ];
      for (const entry of entries) files.add(entry);
    } catch (error) { transaction.abort(); await done.catch(() => undefined); throw error; }
    await done;
    if (navigator.storage?.persist) void navigator.storage.persist().catch(() => undefined);
  } catch (error) { throw storageError(error); }
  finally { database.close(); }
}

export async function renameWebModel(record: CustomModel): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction("models", "readwrite");
    const done = complete(transaction);
    try { transaction.objectStore("models").put(record); }
    catch (error) { transaction.abort(); await done.catch(() => undefined); throw error; }
    await done;
  } catch (error) { throw storageError(error); }
  finally { database.close(); }
}

export async function deleteWebModel(record: CustomModel): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(["models", "files"], "readwrite");
    const done = complete(transaction);
    try {
      transaction.objectStore("models").delete(record.id);
      const files = transaction.objectStore("files");
      for (const path of [record.modelPath, record.metadataPath, ...record.weightPaths]) files.delete(path);
    } catch (error) { transaction.abort(); await done.catch(() => undefined); throw error; }
    await done;
  } catch (error) { throw storageError(error); }
  finally { database.close(); }
}

export async function readWebModelBlob(path: string): Promise<Blob> {
  const database = await openDatabase();
  try {
    const entry = await resultOf(database.transaction("files", "readonly").objectStore("files").get(path)) as StoredFile | undefined;
    if (!entry?.blob) throw new Error("Falta un archivo del modelo importado.");
    return entry.blob;
  } catch (error) { throw storageError(error); }
  finally { database.close(); }
}
