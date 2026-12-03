import { useEffect, useRef, useState, type PointerEvent } from "react";

type Point = { x: number; y: number };
type Stroke = Point[];
const SIZE = 560;

export function DigitCanvas() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<{ pointerId: number; points: Stroke } | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [current, setCurrent] = useState<Stroke>([]);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, SIZE, SIZE);
    context.strokeStyle = "#202020";
    context.fillStyle = "#202020";
    context.lineWidth = 26;
    context.lineCap = "round";
    context.lineJoin = "round";
    for (const stroke of [...strokes, current]) {
      if (!stroke.length) continue;
      context.beginPath();
      context.moveTo(stroke[0].x * SIZE, stroke[0].y * SIZE);
      if (stroke.length === 1) context.lineTo(stroke[0].x * SIZE + .01, stroke[0].y * SIZE + .01);
      for (const point of stroke.slice(1)) context.lineTo(point.x * SIZE, point.y * SIZE);
      context.stroke();
    }
  }, [strokes, current]);
  const point = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) };
  };
  const down = (event: PointerEvent<HTMLCanvasElement>) => {
    if (drawing.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const points = [point(event)];
    drawing.current = { pointerId: event.pointerId, points };
    setCurrent(points);
  };
  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    const active = drawing.current;
    if (!active || active.pointerId !== event.pointerId) return;
    active.points = [...active.points, point(event)];
    setCurrent(active.points);
  };
  const end = (event: PointerEvent<HTMLCanvasElement>) => {
    const active = drawing.current;
    if (!active || active.pointerId !== event.pointerId) return;
    drawing.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    setStrokes((before) => [...before, active.points]);
    setCurrent([]);
  };
  return <div className="neura-digit-editor">
    <p>Escribe un dígito del 0 al 9 en el área de dibujo.</p>
    <canvas ref={canvas} width={SIZE} height={SIZE} aria-label="Área para dibujar un dígito" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
    <div className="neura-custom-actions"><button type="button" disabled={!strokes.length} onClick={() => setStrokes((before) => before.slice(0, -1))}>Deshacer</button><button type="button" disabled={!strokes.length && !current.length} onClick={() => { setStrokes([]); setCurrent([]); }}>Limpiar</button><button type="button" disabled title="Todavía no hay un modelo entrenado de dígitos">Identificar</button></div>
    <p>No hay un modelo de dígitos disponible. El reconocimiento y el entrenamiento local siguen pendientes; este lienzo no genera resultados simulados.</p>
  </div>;
}
