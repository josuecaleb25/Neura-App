export type ThemeMode = "light" | "dark";

export const THEME_STORAGE_KEY = "neura.theme";

export function resolveInitialTheme(saved: string | null, prefersDark: boolean): ThemeMode {
  if (saved === "light" || saved === "dark") return saved;
  return prefersDark ? "dark" : "light";
}

