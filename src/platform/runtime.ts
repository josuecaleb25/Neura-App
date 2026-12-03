import { isTauri } from "@tauri-apps/api/core";

const desktop = isTauri();
export const runtime = { desktop, web: !desktop } as const;
