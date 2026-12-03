import { NeuraLogo } from "../home/NeuraLogo";
import type { SessionImage } from "../sessions/sessionTypes";
import { IdentificationResult } from "./IdentificationResult";

const stageText: Partial<Record<SessionImage["status"], string>> = {
  preparing: "Preparando imagen…",
  "loading-model": "Cargando modelo…",
  identifying: "Identificando imagen…",
  cancelled: "Solicitud cancelada. Se descartarán los resultados; un cálculo ya iniciado puede terminar internamente.",
  failed: "Ocurrió un error al identificar la imagen.",
  unavailable: "No se pudo utilizar ninguno de los modelos seleccionados.",
};

export function IdentificationReply({ image, onCancel }: { image: SessionImage; onCancel: () => void }) {
  const active = image.status === "preparing" || image.status === "loading-model" || image.status === "identifying";
  const successful = image.results.filter((result) => result.status === "completed");
  const intro = active ? stageText[image.status] : image.status === "cancelled" || image.status === "failed" || image.status === "unavailable"
    ? stageText[image.status]
    : image.results.length > 1 && successful.length === 0 ? "No pude identificar la imagen con suficiente confianza. Puedes revisar las predicciones de cada modelo."
    : image.results.length > 1 ? "He analizado la imagen con los modelos seleccionados. Estos son los resultados de cada uno."
    : successful.length === 1 ? `La imagen parece corresponder a «${successful[0].label}».`
    : "No pude identificar esta imagen con suficiente confianza utilizando el modelo seleccionado.";
  return <div className="neura-reply" aria-live={active ? "polite" : "off"}>
    <div className="neura-reply-brand"><span className="neura-reply-logo"><NeuraLogo /></span><strong>Neura</strong></div>
    <p className="neura-reply-intro">{intro}{active && <span className="neura-reply-pulse" aria-hidden="true" />}</p>
    {image.error && <p className="neura-reply-error" role="status">{image.error}</p>}
    {image.results.map((result) => <IdentificationResult key={`${result.subcategoryId}-${result.modelId}`} result={result} />)}
    {active && <button className="neura-reply-cancel" type="button" onClick={onCancel}>Cancelar operación</button>}
  </div>;
}
