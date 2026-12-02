import { useMemo } from "react";
import { displayP3, safeAlpha, safeScale, vibrancyStops } from "./material";
import { filmGrainOpacity, filmGrainSize, filmGrainTile } from "./themeSwatch";
import { DARK_GRAIN_OPACITY, LIGHT_GRAIN_OPACITY } from "./tokens";
import { useTheme } from "../features/theme/ThemeProvider";

type Props = { grainOpacity?: number; grainScale?: number; surface?: "window" | "peek" };

/** Web fallback adapted from Ardia's packages/demo/src/shims/web/gl/Vibrancy.tsx. */
export function WindowBackdrop({ grainOpacity, grainScale = 1, surface = "window" }: Props = {}) {
  const { theme } = useTheme();
  const tintToken = surface === "peek" ? "--app-peek-tint" : "--app-window-tint";
  const tintColor = getComputedStyle(document.documentElement).getPropertyValue(tintToken);
  const [top, bottom] = useMemo(() => vibrancyStops(theme, tintColor), [theme, tintColor]);
  const opacity = safeAlpha(filmGrainOpacity(grainOpacity ?? (theme === "dark" ? DARK_GRAIN_OPACITY : LIGHT_GRAIN_OPACITY)));
  const tile = useMemo(() => opacity > 0 ? filmGrainTile() : null, [opacity]);
  const size = filmGrainSize(safeScale(grainScale));
  return <div className="ardia-backdrop" aria-hidden="true">
    <div className={`ardia-vibrancy${surface === "peek" ? " is-peek" : ""}`} style={{ backgroundImage: `linear-gradient(to bottom in display-p3, ${displayP3(top)}, ${displayP3(bottom)})` }} />
    {tile && opacity > 0 && <div className="ardia-film-grain" style={{ opacity, backgroundImage: `url(${tile})`, backgroundSize: `${size}px ${size}px` }} />}
  </div>;
}
