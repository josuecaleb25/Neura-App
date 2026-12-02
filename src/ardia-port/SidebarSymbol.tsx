// Resource 277 and its regular-weight fit come from Ardia's generated
// packages/demo/src/shims/web/symbols/data.ts; transform rules match render.ts.
const PATH = '<rect x="3.16" y="6.24" width="25.67" height="19.52" rx="3.13"/><path d="M12.09 6.24L12.09 25.76"/><path d="M6.55 10.7L8.8 10.7" stroke-width="1.35"/><path d="M6.55 13.85L8.8 13.85" stroke-width="1.35"/><path d="M6.55 17L8.8 17" stroke-width="1.35"/>';
const POINT_SIZE = 13;
const CANVAS = Math.ceil(POINT_SIZE * 3);
const FIT = [1.3408, 1.005, -0.0037, -0.0206, 0.0657, 0, 1] as const;
const unit = FIT[0] * POINT_SIZE / 32;
const transform = `translate(${(CANVAS / 2 + FIT[2] * POINT_SIZE).toFixed(3)} ${(CANVAS / 2 + FIT[3] * POINT_SIZE).toFixed(3)}) rotate(${FIT[5]}) scale(${(unit * FIT[1]).toPrecision(5)} ${(unit / FIT[1]).toPrecision(5)}) translate(-16 -16)`;
const strokeWidth = (FIT[4] * POINT_SIZE / unit).toPrecision(5);

export function SidebarSymbol() {
  return <svg viewBox={`0 0 ${CANVAS} ${CANVAS}`} aria-hidden="true" focusable="false">
    <g transform={transform} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: PATH }} />
  </svg>;
}
