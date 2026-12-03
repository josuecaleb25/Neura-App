import { useEffect, useRef, useState, type DragEvent } from "react";
import { HomeIcon } from "../home/HomeIcon";
import type { SessionImage } from "../sessions/sessionTypes";
import { CameraPopover } from "./CameraPopover";

export function ImageComposer({ hasImages, pending, available, active, onAddImage, onRemovePending, onSend }: { hasImages: boolean; pending: readonly SessionImage[]; available: boolean; active: boolean; onAddImage: (file: File) => void; onRemovePending: (id: string) => void; onSend: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const cameraButton = useRef<HTMLButtonElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  useEffect(() => { if (!active) setCameraOpen(false); }, [active]);
  const accept = (files: FileList | readonly File[]) => {
    const selected = Array.from(files);
    if (!selected.length) return;
    if (selected.some((file) => !file.type.startsWith("image/") || file.size === 0 || file.size > 20 * 1024 * 1024)) { setError("Selecciona imágenes válidas de hasta 20 MB cada una."); return; }
    setError("");
    selected.forEach(onAddImage);
  };
  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    accept(event.dataTransfer.files);
  };
  return <div className={`neura-image-composer${dragging ? " is-dragging" : ""}`} onDragOver={(event) => { if (!event.dataTransfer.types.contains("Files")) return; event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={drop}>
    <div className="neura-composer-prompt"><HomeIcon name="image" size={18} /><span>{hasImages ? "Añade otra imagen..." : "Arrastra una imagen aquí"}</span></div>
    {pending.length > 0 && <div className="neura-pending-images" aria-label="Imágenes preparadas">{pending.map((image) => <div key={image.id} className="neura-pending-image"><img src={image.url} alt="" /><span title={image.file.name}>{image.file.name}</span><button type="button" onClick={() => onRemovePending(image.id)} aria-label={`Quitar ${image.file.name}`}><HomeIcon name="close" size={15} /></button></div>)}</div>}
    <div className="neura-composer-controls">
      <input ref={input} className="neura-file-input" type="file" accept="image/*" multiple aria-label="Seleccionar imagen" tabIndex={-1} hidden onChange={(event) => { accept(event.currentTarget.files ?? []); event.currentTarget.value = ""; }} />
      <button className="neura-composer-add" type="button" onClick={() => input.current?.click()}><HomeIcon name="add" size={18} /><span>Añadir imagen</span></button>
      <button ref={cameraButton} className="neura-composer-camera" type="button" aria-label="Abrir cámara" title="Abrir cámara" onClick={() => setCameraOpen(true)}><HomeIcon name="photo_camera" size={19} /></button>
      <button className="neura-composer-identify" type="button" disabled={!available || pending.length === 0} onClick={onSend} aria-label="Identificar imágenes" title={!available ? "Modelo no disponible" : pending.length ? "Identificar imágenes" : "Añade una imagen para identificar"}><HomeIcon name="send" size={20} /></button>
    </div>
    {!available && <p className="neura-composer-error">Los modelos de esta sesión aún no están disponibles.</p>}
    {error && <p className="neura-composer-error" role="status">{error}</p>}
    {cameraOpen && active && <CameraPopover onClose={() => { setCameraOpen(false); cameraButton.current?.focus({ preventScroll: true }); }} onUse={(file) => accept([file])} />}
  </div>;
}
