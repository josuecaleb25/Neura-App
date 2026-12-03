import lightLogo from "../../assets/branding/neura-light.svg";
import darkLogo from "../../assets/branding/neura-dark.svg";
import { useTheme } from "../theme/ThemeProvider";

export function NeuraLogo() {
  const { theme } = useTheme();
  return <span className="neura-logo" data-theme={theme} role="img" aria-label="Logotipo de Neura">
    <img className="neura-logo-light" src={lightLogo} alt="" aria-hidden="true" />
    <img className="neura-logo-dark" src={darkLogo} alt="" aria-hidden="true" />
  </span>;
}
