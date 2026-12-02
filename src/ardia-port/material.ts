/** Ardia's Web material blend, now fed neutral CSS tint tokens. */
import type { ThemeMode } from "../features/theme/palettes";
type Rgba = [number, number, number, number];
const MATERIAL = {
  dark: { material: [42 / 255, 42 / 255, 42 / 255], baseTint: { white: 0, alpha: 0.4 }, gradientOpacity: 0.5 },
  light: { material: [211.2 / 255, 211.2 / 255, 211.2 / 255], baseTint: { white: 1, alpha: 0.8 }, gradientOpacity: 0.75 },
} as const;

const hsl = ([r, g, b]: number[]): [number, number, number] => {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const hue = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hue / 6, s, l];
};

const fromHsl = (h: number, s: number, l: number): number[] => {
  const channel = (p: number, q: number, t0: number) => {
    let t = t0; if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  if (!s) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return [channel(p, q, h + 1 / 3), channel(p, q, h), channel(p, q, h - 1 / 3)];
};

function parseColor(color: string): number[] | null {
  const rgb = color.trim().match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
  if (rgb) {
    const channels = rgb.slice(1, 4).map((value) => Math.min(255, Math.max(0, Number(value))) / 255);
    const alpha = rgb[4] ? (rgb[4].endsWith("%") ? Number.parseFloat(rgb[4]) / 100 : Number(rgb[4])) : 1;
    return [...channels, Math.min(1, Math.max(0, alpha))];
  }
  const raw = color.trim().replace(/^#/, "");
  if (!/^(?:[\da-f]{3}|[\da-f]{6})$/i.test(raw)) return null;
  const full = raw.length === 3 ? [...raw].map((part) => part + part).join("") : raw;
  return [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16) / 255).concat(1);
}

export function vibrancyStops(theme: ThemeMode, tintColor: string): [Rgba, Rgba] {
  const material = theme === "dark" ? MATERIAL.dark : MATERIAL.light;
  const color = parseColor(tintColor) ?? [0.5, 0.5, 0.5, 1];
  const [h, s, l] = hsl(color);
  const lighter = fromHsl(h, s, Math.min(1, l + 0.06));
  const under = material.material.map((value) => material.baseTint.white * material.baseTint.alpha + value * (1 - material.baseTint.alpha));
  const alpha = 0.36 * material.gradientOpacity;
  const over = (channels: number[]): Rgba => [0, 1, 2].map((i) => alpha * channels[i]! + (1 - alpha) * under[i]!).concat(1) as Rgba;
  return [over(color), over(lighter)];
}

export function displayP3([r, g, b]: Rgba): string {
  return `color(display-p3 ${[r, g, b].map((value) => +value.toFixed(5)).join(" ")} / 1)`;
}

export const defaultPeekFill = () => "var(--app-peek)";

export const safeAlpha = (value: number | undefined, fallback = 0) => Number.isFinite(value) ? Math.min(1, Math.max(0, value!)) : fallback;
export const safeScale = (value: number | undefined) => Number.isFinite(value) ? Math.max(value!, 0.25) : 1;
