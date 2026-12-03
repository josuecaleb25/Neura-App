import { useEffect, useRef, useState, type DragEvent } from "react";
import { HomeIcon } from "../home/HomeIcon";
import type { CustomModel } from "./customModelStore";
import { ImportValidationError, validateImport } from "./customModelStore";
import { DigitCanvas } from "./DigitCanvas";
import { runtime } from "../../platform/runtime";

type Props = {
  models: readonly CustomModel[];
  registryError: string;
  onImport: (files: readonly File[], name: string) => Promise<CustomModel>;
  onRename: (id: string, name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onUse: (id: string) => void;
};
type Mode = "home" | "import" | "models" | "create" | "digits";
type ImportStatus = "waiting" | "validating" | "valid" | "incomplete" | "incompatible" | "saving" | "completed" | "storage-error";
const statusNames: Record<ImportStatus, string> = { waiting: "Esperando archivos", validating: "Validando modelo", valid: "Modelo válido", incomplete: "Archivos incompletos", incompatible: "Formato incompatible", saving: "Guardando modelo", completed: "Importación completada", "storage-error": "Error de almacenamiento" };

export function CustomHub({ models, registryError, onImport, onRename, onDelete, onUse }: Props) {
  const [mode, setMode] = useState<Mode>("home");
  const [files, setFiles] = useState<File[]>([]);
  const [name, setName] = useState("");
  const [labels, setLabels] = useState<string[]>([]);
  const [validation, setValidation] = useState("");
  const [importStatus, setImportStatus] = useState<ImportStatus>("waiting");
  const [imported, setImported] = useState<CustomModel | null>(null);
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  useEffect(() => { folder.current?.setAttribute("webkitdirectory", ""); }, []);
  useEffect(() => {
    let live = true;
    if (!files.length) { setLabels([]); return; }
    setImportStatus("validating"); setValidation(""); setLabels([]);
    void validateImport(files).then(({ labels: found }) => { if (live) { setLabels(found); setImportStatus("valid"); setValidation("Los archivos y la salida del modelo son compatibles."); } }).catch((error: unknown) => { if (live) { setLabels([]); setImportStatus(error instanceof ImportValidationError && error.kind === "incomplete" ? "incomplete" : "incompatible"); setValidation(error instanceof Error ? error.message : "Archivos no compatibles."); } });
    return () => { live = false; };
  }, [files]);
  const choose = (picked: FileList | null) => { if (picked?.length) { setFiles(Array.from(picked)); setName(""); setImported(null); setImportStatus("validating"); } };
  const drop = (event: DragEvent<HTMLDivElement>) => { event.preventDefault(); if (!busy) choose(event.dataTransfer.files); };
  const submit = async () => {
    setBusy(true);
    setImportStatus("saving"); setValidation("");
    try {
      const model = await onImport(files, name);
      setImported(model); setFiles([]); setName(""); setImportStatus("completed"); setValidation("Modelo guardado en este dispositivo.");
    } catch (error) { setImportStatus(error instanceof ImportValidationError ? error.kind : "storage-error"); setValidation(error instanceof Error ? error.message : "No se pudo guardar el modelo."); }
    finally { setBusy(false); }
  };
  const rename = async (id: string) => {
    try { await onRename(id, draftName); setEditing(null); setValidation(""); }
    catch (error) { setValidation(error instanceof Error ? error.message : "No se pudo renombrar el modelo."); }
  };
  const remove = async (id: string) => {
    try { await onDelete(id); setConfirming(null); setValidation(""); }
    catch (error) { setValidation(error instanceof Error ? error.message : "No se pudo eliminar el modelo."); }
  };
  return <div className="neura-subcategory-view neura-custom-hub">
    <HomeIcon name="tune" size={32} />
    <h1>{mode === "home" ? "Personalizado" : mode === "import" ? "Importar modelo" : mode === "models" ? "Mis modelos" : mode === "digits" ? "Dibuja un número" : "Crear modelo"}</h1>
    {registryError && <p role="alert">{registryError}</p>}
    {mode !== "home" && <button className="neura-custom-back" type="button" onClick={() => setMode(mode === "digits" ? "create" : "home")}>Volver</button>}
    {mode === "home" && <div className="neura-subcategory-grid neura-custom-cards">
      {([ ["create", "Crear modelo", "add"], ["import", "Importar modelo", "upload_file"], ["models", "Mis modelos", "folder_open"] ] as const).map(([next, title, icon]) => <button className="neura-subcategory-card" type="button" key={next} onClick={() => setMode(next)}><span className="neura-subcategory-card-content"><HomeIcon name={icon} size={24} /><span>{title}</span></span></button>)}
    </div>}
    {mode === "import" && <div className="neura-custom-panel">
      <p>Importa model.json, metadata.json y todos los archivos de pesos de un modelo de imágenes de Teachable Machine.</p>
      <div className="neura-custom-drop" onDragOver={(event) => { if (event.dataTransfer.types.contains("Files")) event.preventDefault(); }} onDrop={drop}>Arrastra aquí model.json, metadata.json y los archivos de pesos.</div>
      <input ref={input} type="file" multiple hidden onChange={(event) => { choose(event.currentTarget.files); event.currentTarget.value = ""; }} />
      <input ref={folder} type="file" multiple hidden onChange={(event) => { choose(event.currentTarget.files); event.currentTarget.value = ""; }} />
      <div className="neura-custom-actions"><button type="button" disabled={busy} onClick={() => input.current?.click()}>Seleccionar archivos</button><button type="button" disabled={busy} onClick={() => folder.current?.click()}>Seleccionar carpeta</button></div>
      {files.length > 0 && <><h2>Archivos detectados</h2><ul>{files.map((file, index) => <li key={`${file.name}-${index}`}>{file.name}</li>)}</ul></>}
      <label>Nombre del modelo<input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="Escribe un nombre" /></label>
      {labels.length > 0 && <><h2>Clases detectadas ({labels.length})</h2><p>{labels.join(" · ")}</p></>}
      <p className="neura-import-status" role="status"><strong>{statusNames[importStatus]}</strong>{validation ? ` · ${validation}` : ""}</p>
      <button className="neura-custom-primary" type="button" disabled={(importStatus !== "valid" && importStatus !== "storage-error") || !labels.length || !name.trim() || busy} onClick={() => void submit()}>{busy ? "Guardando…" : "Importar modelo"}</button>
      {imported && <div className="neura-custom-actions"><button type="button" onClick={() => onUse(imported.id)}>Usar modelo</button><button type="button" onClick={() => setMode("models")}>Abrir Mis modelos</button></div>}
      <p>Por seguridad, importa archivos extraídos; ZIP y rutas externas no están admitidos.</p>
      {runtime.web && <p>Los modelos quedan en este navegador y sitio. El navegador puede borrar sus datos si falta espacio o se eliminan los datos del sitio.</p>}
    </div>}
    {mode === "models" && <div className="neura-custom-panel neura-custom-model-list">
      {models.length === 0 && <p>Aún no hay modelos personalizados importados.</p>}
      {models.map((model) => <article key={model.id} className="neura-custom-model">
        {editing === model.id ? <div className="neura-custom-actions"><input value={draftName} maxLength={80} onChange={(event) => setDraftName(event.target.value)} aria-label="Nuevo nombre" /><button type="button" onClick={() => void rename(model.id)}>Guardar</button></div> : <h2>{model.name}</h2>}
        <p>Clasificación de imágenes · {model.labels.length} clases · Disponible · {new Date(model.createdAt).toLocaleDateString("es-PE")}</p>
        <div className="neura-custom-actions"><button type="button" onClick={() => onUse(model.id)}>Usar en nueva sesión</button><button type="button" onClick={() => setOpened(opened === model.id ? null : model.id)}>{opened === model.id ? "Ocultar clases" : "Ver clases"}</button><button type="button" onClick={() => { setEditing(model.id); setDraftName(model.name); }}>Renombrar</button><button type="button" onClick={() => setConfirming(model.id)}>Eliminar</button></div>
        {opened === model.id && <p>{model.labels.join(" · ")}</p>}
        {confirming === model.id && <div className="neura-custom-confirm"><p>¿Eliminar «{model.name}»? Esta acción no se puede deshacer.</p><button type="button" onClick={() => void remove(model.id)}>Confirmar eliminación</button><button type="button" onClick={() => setConfirming(null)}>Cancelar</button></div>}
      </article>)}
      {validation && <p role="status">{validation}</p>}
    </div>}
    {mode === "create" && <div className="neura-subcategory-grid neura-custom-cards"><button className="neura-subcategory-card" type="button" onClick={() => setValidation("La creación y el entrenamiento de clasificadores de imágenes están pendientes.")}><span className="neura-subcategory-card-content"><HomeIcon name="image" size={24} /><span>Clasificación de imágenes</span></span></button><button className="neura-subcategory-card" type="button" onClick={() => setMode("digits")}><span className="neura-subcategory-card-content"><HomeIcon name="draw" size={24} /><span>Reconocimiento de dibujos</span></span></button>{validation && <p role="status">{validation}</p>}</div>}
    {mode === "digits" && <DigitCanvas />}
  </div>;
}
