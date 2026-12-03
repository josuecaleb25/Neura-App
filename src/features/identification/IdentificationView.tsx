import { useEffect, useRef } from "react";
import { HomeIcon } from "../home/HomeIcon";
import { integratedModelFor } from "../models/integratedModels";
import type { CustomModel } from "../models/customModelStore";
import type { IdentificationSession } from "../sessions/sessionTypes";
import { IdentificationReply } from "./IdentificationReply";
import { ImageAttachment } from "./ImageAttachment";
import { ImageComposer } from "./ImageComposer";
import "./identification.css";

export function IdentificationView({ session, customModels, visible, onAddImage, onRemoveImage, onSendPending, onCancelImage }: { session: IdentificationSession; customModels: readonly CustomModel[]; visible: boolean; onAddImage: (file: File) => void; onRemoveImage: (imageId: string) => void; onSendPending: () => void; onCancelImage: (imageId: string) => void }) {
  const history = useRef<HTMLDivElement>(null);
  const priorCount = useRef(session.images.length);
  useEffect(() => {
    if (session.images.length > priorCount.current && history.current) history.current.scrollTop = history.current.scrollHeight;
    priorCount.current = session.images.length;
  }, [session.images.length]);
  const pending = session.pendingImages ?? [];
  const available = session.subcategoryIds.some((id) => !!integratedModelFor(id)) || customModels.some((model) => session.modelIds?.includes(model.id));
  const composer = <ImageComposer hasImages={session.images.length > 0} pending={pending} available={available} active={visible} onAddImage={onAddImage} onRemovePending={onRemoveImage} onSend={onSendPending} />;
  if (session.images.length === 0) return <div className="neura-identification-view">
    <div className="neura-identification-empty-scroll"><div className="neura-identification-empty">
      <HomeIcon name="document_scanner" size={40} />
      <h1>¿Qué quieres identificar?</h1>
      <p>Añade una imagen para comenzar.</p>
      {composer}
    </div></div>
  </div>;
  return <div className="neura-identification-view">
    <div ref={history} className="neura-identification-history" aria-label="Imágenes de la sesión"><div className="neura-identification-column">
      {session.images.map((image) => <div className="neura-identification-entry" key={image.id}>
        <ImageAttachment image={image} onRemove={() => onRemoveImage(image.id)} />
        <IdentificationReply image={image} onCancel={() => onCancelImage(image.id)} />
      </div>)}
    </div></div>
    <div className="neura-identification-bottom">{composer}</div>
  </div>;
}
