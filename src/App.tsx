import { WindowChrome } from "./ardia-port/WindowChrome";
import { ThemeProvider } from "./features/theme/ThemeProvider";
import "./App.css";

export default function App() {
  return <ThemeProvider><WindowChrome /></ThemeProvider>;
}
