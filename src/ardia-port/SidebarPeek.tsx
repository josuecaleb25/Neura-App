import type { CSSProperties, ReactNode } from "react";
import { chromeLayout } from "./layout";
import { WindowBackdrop } from "./WindowBackdrop";
import { defaultPeekFill } from "./material";

export function SidebarPeek({ width, height, sidebarWidth, dock, peek, children, onEnter, onLeave }: {
  width: number; height: number; sidebarWidth: number; dock: number; peek: number;
  children: ReactNode; onEnter: () => void; onLeave: () => void;
}) {
  const frame = chromeLayout(width, height, sidebarWidth, dock, peek).peek;
  if (!frame) return null;
  const style: CSSProperties = { left: frame.x, top: frame.y, width: frame.width, height: frame.height, borderRadius: frame.radius, backgroundColor: defaultPeekFill(), opacity: peek };
  return <aside className="ardia-sidebar is-peeking" style={style} onPointerEnter={onEnter} onPointerLeave={onLeave}>
      <div className="ardia-peek-backdrop" style={{ left: -frame.x, top: -frame.y, width, height }} aria-hidden="true"><WindowBackdrop surface="peek" /></div>
      {children}
    </aside>;
}
