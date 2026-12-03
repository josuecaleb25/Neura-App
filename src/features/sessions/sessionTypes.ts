import type { CategoryId, SubcategoryId } from "../catalog/categoryCatalog";

export type IdentificationResultData = {
  categoryId: CategoryId;
  subcategoryId: SubcategoryId;
  modelId: string;
  modelName?: string;
  status: "completed" | "inconclusive" | "unavailable" | "failed";
  label?: string;
  confidence?: number;
  error?: string;
  detail?: string;
  matches: { label: string; confidence: number }[];
};

export type SessionImage = {
  id: string;
  sendId?: string;
  file: File;
  url: string;
  status: "unprocessed" | "preparing" | "loading-model" | "identifying" | "completed" | "inconclusive" | "unavailable" | "failed" | "cancelled";
  error?: string;
  results: IdentificationResultData[];
};

export type IdentificationSession = {
  id: string;
  name: string;
  categoryIds: CategoryId[]; // Newly created sessions contain one; older combined sessions retain their original categories.
  subcategoryIds: SubcategoryId[];
  modelIds?: string[];
  createdAt: string;
  pinned: boolean;
  archived: boolean;
  images: SessionImage[];
  pendingImages?: SessionImage[];
};

export const sessionHasMultipleCategories = (session: IdentificationSession) => new Set(session.categoryIds).size > 1;
