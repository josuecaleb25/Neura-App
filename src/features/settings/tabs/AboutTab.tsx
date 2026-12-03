import tauriConfig from "../../../../src-tauri/tauri.conf.json";
import lightLogo from "../../../assets/branding/neura-light.svg";
import darkLogo from "../../../assets/branding/neura-dark.svg";
import { useTheme } from "../../theme/ThemeProvider";

export function AboutTab() {
  const { theme } = useTheme();

  return <div className="settings-tab-body settings-tab-about">
    <section className="about-surface" aria-label="Información de Neura">
      <div className="about-top">
        <div className="about-identity">
          <span className="about-logo" data-theme={theme} role="img" aria-label="Logotipo de Neura">
            <img className="about-logo-light" src={lightLogo} alt="" aria-hidden="true" />
            <img className="about-logo-dark" src={darkLogo} alt="" aria-hidden="true" />
          </span>
          <h2>Neura</h2>
        </div>
        <span className="about-version">v{tauriConfig.version}</span>
      </div>
      <p className="about-author">Made by Sebas</p>
    </section>
  </div>;
}
