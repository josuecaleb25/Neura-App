import { HomeIcon } from "../home/HomeIcon";
import type { SessionImage } from "../sessions/sessionTypes";

export function ImageAttachment({ image, onRemove }: { image: SessionImage; onRemove: () => void }) {
  return <figure className="neura-image-attachment">
    <img src={image.url} alt={`Imagen adjunta: ${image.file.name}`} />
    <figcaption><span title={image.file.name}>{image.file.name}</span><button type="button" onClick={onRemove} aria-label={`Retirar ${image.file.name}`} title="Retirar imagen"><HomeIcon name="close" size={16} /></button></figcaption>
  </figure>;
}
