import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HomeIcon } from "../home/HomeIcon";
import { runtime } from "../../platform/runtime";

let cameraOwner: symbol | null = null;
type Capture = { file: File; url: string };

function cameraError(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") return "Se denegó el acceso a la cámara. Puedes seleccionar una fotografía desde archivos.";
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") return "No se encontró una cámara disponible.";
    if (error.name === "NotReadableError" || error.name === "TrackStartError") return "La cámara está ocupada o no pudo iniciarse.";
    if (error.name === "OverconstrainedError") return "La cámara seleccionada ya no está disponible.";
    if (error.name === "SecurityError") return "El navegador o WebView impide utilizar la cámara en esta página.";
  }
  return "No se pudo abrir la cámara. Puedes seleccionar una fotografía desde archivos.";
}

export function CameraPopover({ onClose, onUse }: { onClose: () => void; onUse: (file: File) => void }) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const owner = useRef(Symbol("neura-camera"));
  const alive = useRef(false);
  const sequence = useRef(0);
  const stream = useRef<MediaStream | null>(null);
  const capture = useRef<Capture | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const nativeInput = useRef<HTMLInputElement>(null);
  const nativePicker = useRef(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [photo, setPhoto] = useState<Capture | null>(null);
  const [phase, setPhase] = useState<"opening" | "ready" | "captured" | "error">("opening");
  const [message, setMessage] = useState("");

  const stop = useCallback(() => {
    sequence.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) { video.current.pause(); video.current.srcObject = null; }
  }, []);
  const clearPhoto = useCallback(() => {
    if (capture.current) URL.revokeObjectURL(capture.current.url);
    capture.current = null;
    setPhoto(null);
  }, []);
  const start = useCallback(async (selectedDevice = "") => {
    stop();
    const current = sequence.current;
    if (!navigator.mediaDevices?.getUserMedia) { setPhase("error"); setMessage("La cámara directa no está disponible aquí. Puedes usar la cámara del dispositivo desde el selector de archivos."); return; }
    if (!globalThis.isSecureContext && runtime.web) { setPhase("error"); setMessage("La cámara necesita HTTPS o localhost. Puedes seleccionar una fotografía desde archivos."); return; }
    setPhase("opening"); setMessage("Solicitando acceso a la cámara…");
    try {
      if (navigator.permissions?.query) {
        try {
          const permission = await navigator.permissions.query({ name: "camera" as PermissionName });
          if (permission.state === "denied") throw new DOMException("Camera permission denied", "NotAllowedError");
        } catch (error) {
          if (error instanceof DOMException && error.name === "NotAllowedError") throw error;
        }
      }
      if (!alive.current || sequence.current !== current) return;
      const acquired = await navigator.mediaDevices.getUserMedia({ audio: false, video: selectedDevice ? { deviceId: { exact: selectedDevice } } : { facingMode: { ideal: "environment" } } });
      if (!alive.current || sequence.current !== current) { acquired.getTracks().forEach((track) => track.stop()); return; }
      stream.current = acquired;
      acquired.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (alive.current && sequence.current === current) { stop(); setPhase("error"); setMessage("La cámara se desconectó. Puedes seleccionar una fotografía desde archivos."); }
      });
      if (video.current) { video.current.srcObject = acquired; await video.current.play(); }
      if (!alive.current || sequence.current !== current) { acquired.getTracks().forEach((track) => track.stop()); return; }
      setPhase("ready"); setMessage("");
      try {
        const found = await navigator.mediaDevices.enumerateDevices();
        if (alive.current && sequence.current === current) {
          setDevices(found.filter((item) => item.kind === "videoinput"));
          setDeviceId(acquired.getVideoTracks()[0]?.getSettings().deviceId || selectedDevice || found.find((item) => item.kind === "videoinput")?.deviceId || "");
        }
      } catch { /* Camera capture still works when enumeration is unavailable. */ }
    } catch (error) {
      if (alive.current && sequence.current === current) { stop(); setPhase("error"); setMessage(cameraError(error)); }
    }
  }, [stop]);

  useEffect(() => {
    alive.current = true;
    closeButton.current?.focus({ preventScroll: true });
    if (cameraOwner && cameraOwner !== owner.current) { setPhase("error"); setMessage("La cámara ya está abierta en otro panel. Ciérrala allí para usarla aquí."); }
    else { cameraOwner = owner.current; void start(); }
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") onCloseRef.current(); };
    const hide = () => { if (document.hidden && !nativePicker.current) onCloseRef.current(); };
    const returned = () => { nativePicker.current = false; };
    document.addEventListener("keydown", escape);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("focus", returned);
    return () => {
      alive.current = false; stop();
      if (capture.current) URL.revokeObjectURL(capture.current.url);
      capture.current = null;
      if (cameraOwner === owner.current) cameraOwner = null;
      document.removeEventListener("keydown", escape);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("focus", returned);
    };
  }, [start, stop]);

  const takePhoto = async () => {
    const source = video.current;
    if (!source?.videoWidth || !source.videoHeight || !stream.current) { setMessage("La vista previa todavía no está lista para capturar."); return; }
    const scale = Math.min(1, 1600 / Math.max(source.videoWidth, source.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(source.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(source.videoHeight * scale));
    try {
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const current = sequence.current;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!alive.current || sequence.current !== current) return;
      if (!blob) throw new Error("Capture failed");
      const file = new File([blob], `neura-camara-${Date.now()}.jpg`, { type: "image/jpeg" });
      const taken = { file, url: URL.createObjectURL(file) };
      clearPhoto(); capture.current = taken; setPhoto(taken); stop(); setPhase("captured"); setMessage("");
    } catch { if (alive.current) setMessage("No se pudo capturar la fotografía. Inténtalo de nuevo."); }
    finally { canvas.width = canvas.height = 0; }
  };

  return createPortal(<div className="neura-camera-popover" role="dialog" aria-modal="false" aria-label="Cámara">
    <div className="neura-camera-header"><h2>Cámara</h2><button ref={closeButton} type="button" aria-label="Cerrar cámara" onClick={onClose}><HomeIcon name="close" size={18} /></button></div>
    {photo ? <img className="neura-camera-preview" src={photo.url} alt="Fotografía capturada" /> : <video ref={video} className="neura-camera-preview" autoPlay playsInline muted aria-label="Vista previa de la cámara" />}
    {devices.length > 1 && !photo && <label className="neura-camera-device">Cámara<select value={deviceId} onChange={(event) => { setDeviceId(event.target.value); void start(event.target.value); }}>{devices.map((item, index) => <option key={item.deviceId} value={item.deviceId}>{item.label || `Cámara ${index + 1}`}</option>)}</select></label>}
    {message && <p className="neura-camera-message" role="status">{message}</p>}
    {phase === "ready" && <button className="neura-camera-shutter" type="button" aria-label="Capturar fotografía" onClick={() => void takePhoto()}><span /></button>}
    {phase === "captured" && photo && <div className="neura-camera-actions"><button type="button" onClick={() => { clearPhoto(); void start(deviceId); }}>Repetir</button><button type="button" onClick={() => { onUse(photo.file); onClose(); }}>Utilizar imagen</button><button type="button" onClick={onClose}>Cancelar</button></div>}
    {phase === "error" && <div className="neura-camera-actions"><button type="button" onClick={() => { if (!cameraOwner || cameraOwner === owner.current) { cameraOwner = owner.current; void start(deviceId); } }}>Reintentar</button></div>}
    {!photo && <div className="neura-camera-actions"><input ref={nativeInput} type="file" accept="image/*" capture="environment" hidden onChange={(event) => { nativePicker.current = false; const file = event.currentTarget.files?.[0]; if (file) { onUse(file); onClose(); } event.currentTarget.value = ""; }} /><button type="button" onClick={() => { nativePicker.current = true; stop(); setPhase("error"); setMessage("Puedes elegir una foto o volver a abrir la cámara directa."); nativeInput.current?.click(); }}>Elegir foto del dispositivo</button></div>}
  </div>, document.body);
}
