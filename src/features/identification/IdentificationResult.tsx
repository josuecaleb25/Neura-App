import { useState } from "react";
import { HomeIcon } from "../home/HomeIcon";
import type { IdentificationResultData } from "../sessions/sessionTypes";
import { categoryById, subcategoryById } from "../catalog/categoryCatalog";

const percent = new Intl.NumberFormat("es-PE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const confidenceLabel = (confidence: number) => `${percent.format(Math.max(0, Math.min(1, confidence)) * 100)} %`;

export function IdentificationResult({ result }: { result: IdentificationResultData }) {
  const [expanded, setExpanded] = useState(false);
  const subcategory = subcategoryById(result.subcategoryId);
  const sorted = [...result.matches].sort((a, b) => b.confidence - a.confidence);
  return <section className="neura-identification-result" aria-label={`Resultado de ${result.modelName ?? result.modelId}`}>
    <div className="neura-result-kicker"><HomeIcon name={subcategory?.icon ?? "document_scanner"} size={19} /><span>{result.modelName ?? subcategory?.name ?? result.modelId}</span></div>
    <h2>{result.status === "completed" ? result.label : result.status === "inconclusive" ? "Resultado no concluyente" : result.status === "failed" ? "Error de identificación" : "Modelo no disponible"}</h2>
    <p>{categoryById(result.categoryId)?.name} · {subcategory?.name ?? result.modelName ?? result.subcategoryId}</p>
    {result.error && <p role="status">{result.error}</p>}
    {result.confidence !== undefined && <div className="neura-result-confidence"><span>Confianza</span><strong>{confidenceLabel(result.confidence)}</strong><div className="neura-confidence-track"><span style={{ width: `${Math.max(0, Math.min(1, result.confidence)) * 100}%` }} /></div></div>}
    {sorted.length > 0 && <>
      <button className="neura-result-expand" type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>Ver resultados del modelo<HomeIcon name={expanded ? "keyboard_arrow_up" : "keyboard_arrow_down"} size={18} /></button>
      {expanded && <div className="neura-confidence-list" aria-label="Predicciones del modelo">{sorted.map((match, index) => <div className="neura-confidence-row" key={`${match.label}-${index}`}>
        <div className="neura-confidence-label"><span>{match.label}</span><span>{confidenceLabel(match.confidence)}</span></div>
        <div className="neura-confidence-track"><span style={{ width: `${Math.max(0, Math.min(1, match.confidence)) * 100}%` }} /></div>
      </div>)}</div>}
    </>}
  </section>;
}
