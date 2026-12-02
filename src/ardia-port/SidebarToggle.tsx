import type { CSSProperties } from "react";
import { SidebarSymbol } from "./SidebarSymbol";

export function SidebarToggle({ open, onToggle, style }: { open: boolean; onToggle: () => void; style?: CSSProperties }) {
  return <button className="ardia-sidebar-toggle" style={style} type="button" aria-label={open ? "Hide sidebar" : "Show sidebar"} aria-pressed={open} onClick={onToggle}>
    <span><SidebarSymbol /></span>
  </button>;
}
