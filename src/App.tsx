import { useEffect } from "react";
import { WindowChrome } from "./ardia-port/WindowChrome";
import { ThemeProvider } from "./features/theme/ThemeProvider";
import "./App.css";

export default function App() {
  useEffect(() => {
    const root = document.documentElement;
    const pointerInput = () => { root.dataset.inputModality = "pointer"; };
    const keyboardInput = (event: KeyboardEvent) => {
      if (["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      root.dataset.inputModality = "keyboard";
    };
    document.addEventListener("pointerdown", pointerInput, true);
    document.addEventListener("keydown", keyboardInput, true);
    return () => {
      document.removeEventListener("pointerdown", pointerInput, true);
      document.removeEventListener("keydown", keyboardInput, true);
      delete root.dataset.inputModality;
    };
  }, []);
  return <ThemeProvider><WindowChrome /></ThemeProvider>;
}
