import "material-symbols/rounded.css";

export type HomeIconName = "smartphone" | "deployed_code" | "layers" | "tune" | "arrow_outward" | "arrow_forward" | "keyboard_arrow_left" | "keyboard_arrow_right" | "keyboard_arrow_up" | "keyboard_arrow_down" | "add" | "search" | "document_scanner" | "image" | "photo_camera" | "send" | "more_horiz" | "keep" | "edit" | "content_copy" | "vertical_split" | "swap_horiz" | "archive" | "unarchive" | "delete" | "close" | "check" | "remove" | "restart_alt" | "devices" | "memory" | "keyboard" | "headphones" | "home" | "kitchen" | "construction" | "school" | "description" | "recycling" | "hardware" | "glass_cup" | "carpenter" | "eco" | "pets" | "yard" | "nutrition" | "category" | "texture" | "foundation" | "commute" | "directions_car" | "flight" | "directions_boat" | "train" | "restaurant" | "dinner_dining" | "local_cafe" | "cake" | "bakery_dining" | "upload_file" | "folder_open" | "draw";

export function HomeIcon({ name, size }: { name: HomeIconName; size: number }) {
  return <span className="neura-home-icon material-symbols-rounded" style={{ fontSize: `${size}px`, fontVariationSettings: `"FILL" 0, "wght" 400, "GRAD" 0, "opsz" ${size}` }} aria-hidden="true">{name}</span>;
}
