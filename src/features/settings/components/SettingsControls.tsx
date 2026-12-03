import { useRef, type KeyboardEvent } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import type { ThemeMode } from "../../theme/palettes";
import { revealOriginAtCenter, revealOriginFromPress } from "../../theme/themeReveal";

export function AppearanceControl() {
  const { theme, setTheme } = useTheme();
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const select = (next: ThemeMode, origin: { x: number; y: number }) => {
    setTheme(next, origin);
  };
  const centerOf = (button: HTMLButtonElement) => revealOriginAtCenter(button.getBoundingClientRect());
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const nextIndex = event.key === "ArrowRight" || event.key === "ArrowDown" ? Math.min(index + 1, 1)
      : event.key === "ArrowLeft" || event.key === "ArrowUp" ? Math.max(index - 1, 0)
        : event.key === "Home" ? 0 : event.key === "End" ? 1 : -1;
    if (nextIndex < 0) return;
    event.preventDefault();
    const nextTheme = nextIndex === 0 ? "light" : "dark";
    select(nextTheme, centerOf(buttons.current[nextIndex]!));
    buttons.current[nextIndex]?.focus();
  };
  return <section className="appearance-row" aria-labelledby="appearance-choice-title">
    <div className="settings-row-copy"><h2 id="appearance-choice-title">Tema</h2><p>Elige la apariencia general de la aplicación.</p></div>
    <div className="appearance-segmented" role="radiogroup" aria-label="Tema">
      <span className={`appearance-indicator${theme === "dark" ? " is-dark" : ""}`} aria-hidden="true" />
      {(["light", "dark"] as const).map((mode, index) => <button key={mode} ref={(node) => { buttons.current[index] = node; }} className={`appearance-option${theme === mode ? " is-selected" : ""}`} type="button" role="radio" aria-checked={theme === mode} tabIndex={theme === mode ? 0 : -1} onClick={(event) => select(mode, revealOriginFromPress(event, event.currentTarget.getBoundingClientRect()))} onKeyDown={(event) => handleKeyDown(event, index)}>
        <span>{mode === "light" ? "Claro" : "Oscuro"}</span>
      </button>)}
    </div>
  </section>;
}
