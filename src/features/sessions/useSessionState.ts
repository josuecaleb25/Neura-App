import { useEffect, useRef, useState } from "react";
import { categoryById, type CategoryId, type SubcategoryId } from "../catalog/categoryCatalog";
import { sessionHasMultipleCategories, type IdentificationSession, type SessionImage } from "./sessionTypes";
import { integratedModelFor, selectableSubcategories } from "../models/integratedModels";
import { imageInference } from "../models/imageInference";
import { deleteCustomModel, importCustomModel, listCustomModels, renameCustomModel, type CustomModel } from "../models/customModelStore";

export const DEFAULT_CONFIDENCE_THRESHOLD = 0.70;

const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export function useSessionState() {
  const [sessions, setSessions] = useState<IdentificationSession[]>([]);
  const [customModels, setCustomModels] = useState<CustomModel[]>([]);
  const [customModelsError, setCustomModelsError] = useState("");
  const knownUrls = useRef(new Set<string>());
  const operations = useRef(new Map<string, AbortController>());
  const imageUrl = (file: File) => {
    const url = URL.createObjectURL(file);
    knownUrls.current.add(url);
    return url;
  };

  useEffect(() => {
    const currentUrls = new Set(sessions.flatMap((session) => [...session.images, ...(session.pendingImages ?? [])].map((image) => image.url)));
    for (const url of knownUrls.current) if (!currentUrls.has(url)) URL.revokeObjectURL(url);
    knownUrls.current = currentUrls;
  }, [sessions]);
  useEffect(() => () => {
    for (const controller of operations.current.values()) controller.abort();
    operations.current.clear();
    for (const url of knownUrls.current) URL.revokeObjectURL(url);
    knownUrls.current.clear();
  }, []);
  useEffect(() => {
    let mounted = true;
    void listCustomModels().then((models) => { if (mounted) setCustomModels(models); }).catch((error: unknown) => { if (mounted) setCustomModelsError(error instanceof Error ? error.message : "No se pudo leer el registro de modelos."); });
    return () => { mounted = false; };
  }, []);

  const createSession = (categoryId: CategoryId, requestedIds: readonly SubcategoryId[]) => {
    const category = categoryById(categoryId);
    if (!category || requestedIds.length === 0) return;
    const allowedIds = new Set<SubcategoryId>(selectableSubcategories(category).map((subcategory) => subcategory.id));
    if (requestedIds.some((id) => !allowedIds.has(id))) return;
    const subcategoryIds = [...new Set(requestedIds)];
    const session: IdentificationSession = { id: newId(), name: category.name, categoryIds: [categoryId], subcategoryIds, createdAt: new Date().toISOString(), pinned: false, archived: false, images: [], pendingImages: [] };
    setSessions((current) => [session, ...current]);
    return session.id;
  };
  const createCustomSession = (modelId: string) => {
    const model = customModels.find((item) => item.id === modelId);
    if (!model) return;
    const session: IdentificationSession = { id: newId(), name: model.name, categoryIds: ["custom"], subcategoryIds: [model.subcategoryId], modelIds: [model.id], createdAt: new Date().toISOString(), pinned: false, archived: false, images: [], pendingImages: [] };
    setSessions((current) => [session, ...current]);
    return session.id;
  };
  const importModel = async (files: readonly File[], name: string) => {
    const model = await importCustomModel(files, name);
    setCustomModels((current) => [...current, model]);
    setCustomModelsError("");
    return model;
  };
  const renameModel = async (id: string, name: string) => setCustomModels(await renameCustomModel(id, name));
  const deleteModel = async (id: string) => {
    const cancelled = new Set<string>();
    for (const session of sessions) if (session.modelIds?.includes(id)) for (const image of session.images) {
      const operation = operations.current.get(image.id);
      if (operation) { operation.abort(); cancelled.add(image.id); }
    }
    if (cancelled.size) setSessions((current) => current.map((session) => ({ ...session, images: session.images.map((image): SessionImage => cancelled.has(image.id) ? { ...image, status: "cancelled" } : image) })));
    setCustomModels(await deleteCustomModel(id));
    imageInference.forgetModel(id);
  };
  const restoreSession = (id: string) => {
    setSessions((current) => current.map((session) => session.id === id ? { ...session, archived: false } : session));
  };
  const togglePin = (id: string) => setSessions((current) => current.map((session) => session.id === id ? { ...session, pinned: !session.pinned } : session));
  const renameSession = (id: string, name: string) => {
    const trimmed = name.trim();
    if (trimmed) setSessions((current) => current.map((session) => session.id === id ? { ...session, name: trimmed } : session));
  };
  const duplicateSession = (id: string) => {
    const source = sessions.find((session) => session.id === id);
    if (!source || sessionHasMultipleCategories(source)) return;
    const copy: IdentificationSession = {
      ...source,
      id: newId(),
      name: `${source.name} (copia)`,
      createdAt: new Date().toISOString(),
      pinned: false,
      archived: false,
      categoryIds: [...source.categoryIds],
      subcategoryIds: [...source.subcategoryIds],
      modelIds: source.modelIds ? [...source.modelIds] : undefined,
      images: source.images.map((image): SessionImage => ({
        ...image,
        id: newId(),
        status: image.status === "preparing" || image.status === "loading-model" || image.status === "identifying" ? "cancelled" : image.status,
        url: imageUrl(image.file),
        results: image.results.map((result) => ({ ...result, matches: result.matches.map((match) => ({ ...match })) })),
      })),
      pendingImages: (source.pendingImages ?? []).map((image): SessionImage => ({ ...image, id: newId(), sendId: undefined, status: "unprocessed", error: undefined, url: imageUrl(image.file), results: [] })),
    };
    setSessions((current) => [copy, ...current]);
    return copy.id;
  };
  const archiveSession = (id: string) => {
    setSessions((current) => current.map((session) => session.id === id ? { ...session, archived: true, pinned: false } : session));
  };
  const deleteSession = (id: string) => {
    const session = sessions.find((item) => item.id === id);
    for (const image of session?.images ?? []) operations.current.get(image.id)?.abort();
    setSessions((current) => current.filter((session) => session.id !== id));
  };
  const addImage = (id: string, file: File) => {
    if (!file.type.startsWith("image/") || !file.size || file.size > 20 * 1024 * 1024 || !sessions.some((session) => session.id === id)) return;
    const image: SessionImage = { id: newId(), file, url: imageUrl(file), status: "unprocessed", results: [] };
    setSessions((current) => current.map((session) => session.id === id ? { ...session, pendingImages: [...(session.pendingImages ?? []), image] } : session));
  };
  const removeImage = (sessionId: string, imageId: string) => {
    operations.current.get(imageId)?.abort();
    setSessions((current) => current.map((session) => session.id === sessionId ? { ...session, images: session.images.filter((image) => image.id !== imageId), pendingImages: (session.pendingImages ?? []).filter((image) => image.id !== imageId) } : session));
  };
  const cancelImage = (sessionId: string, imageId: string) => {
    operations.current.get(imageId)?.abort();
    setSessions((current) => current.map((session) => session.id === sessionId ? { ...session, images: session.images.map((image): SessionImage => image.id === imageId ? { ...image, status: "cancelled" } : image) } : session));
  };
  const updateImage = (sessionId: string, imageId: string, edit: (image: SessionImage) => SessionImage) => setSessions((current) => current.map((session) => session.id === sessionId ? { ...session, images: session.images.map((image) => image.id === imageId ? edit(image) : image) } : session));
  const sendPending = (sessionId: string) => {
    const session = sessions.find((item) => item.id === sessionId);
    const pending = session?.pendingImages ?? [];
    if (!session || !pending.length) return;
    const records = [
      ...session.subcategoryIds.map(integratedModelFor).filter((model): model is NonNullable<typeof model> => !!model),
      ...customModels.filter((model) => session.modelIds?.includes(model.id)),
    ];
    if (!records.length) return;
    const sendId = newId();
    const sent = pending.map((image): SessionImage => ({ ...image, sendId, status: "preparing", results: [] }));
    setSessions((current) => current.map((item) => item.id === sessionId ? { ...item, images: [...item.images, ...sent], pendingImages: [] } : item));
    for (const image of sent) {
      const controller = new AbortController();
      operations.current.set(image.id, controller);
      void imageInference.classify(image.file, records, controller.signal, (stage) => {
        if (!controller.signal.aborted) updateImage(sessionId, image.id, (current) => ({ ...current, status: stage }));
      }, (outcome) => {
        if (controller.signal.aborted) return;
        const ordered = [...outcome.predictions].sort((a, b) => b.confidence - a.confidence);
        const top = ordered[0];
        const status = outcome.failure === "load" ? "unavailable" : outcome.error ? "failed" : top && top.confidence >= DEFAULT_CONFIDENCE_THRESHOLD ? "completed" : "inconclusive";
        updateImage(sessionId, image.id, (current) => ({ ...current, results: [...current.results, {
          categoryId: outcome.model.categoryId, subcategoryId: outcome.model.subcategoryId, modelId: outcome.model.id, modelName: outcome.model.name,
          status, label: top?.label, confidence: top?.confidence, error: outcome.error, matches: outcome.predictions,
        }] }));
      }).then(() => {
        if (controller.signal.aborted) return;
        updateImage(sessionId, image.id, (current) => ({ ...current, status: current.results.some((result) => result.status === "completed") ? "completed" : current.results.some((result) => result.status === "inconclusive") ? "inconclusive" : current.results.some((result) => result.status === "failed") ? "failed" : "unavailable" }));
      }).catch((error: unknown) => {
        if (!controller.signal.aborted) updateImage(sessionId, image.id, (current) => ({ ...current, status: "failed", error: error instanceof Error ? error.message : "No se pudo identificar la imagen." }));
      }).finally(() => { operations.current.delete(image.id); });
    }
  };

  return {
    sessions,
    customModels,
    customModelsError,
    createSession,
    createCustomSession,
    importModel,
    renameModel,
    deleteModel,
    restoreSession,
    togglePin,
    renameSession,
    duplicateSession,
    archiveSession,
    deleteSession,
    addImage,
    removeImage,
    cancelImage,
    sendPending,
  };
}
