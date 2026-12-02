/** Film grain generator adapted directly from Ardia's web themeSwatch.ts. */
export const FILM_GRAIN_SIDE = 128;
export const FILM_GRAIN_POINTS = FILM_GRAIN_SIDE;

const fract = (value: number) => value - Math.floor(value);
export function filmGrainHash(x: number, y: number): number {
  let p0 = fract(x * 0.1031), p1 = fract(y * 0.1031), p2 = fract(x * 0.1031);
  const d = p0 * (p1 + 33.33) + p1 * (p2 + 33.33) + p2 * (p0 + 33.33);
  p0 += d; p1 += d; p2 += d;
  return fract((p0 + p1) * p2);
}

export function filmGrainAlpha(): Uint8ClampedArray {
  const bytes = new Uint8ClampedArray(FILM_GRAIN_SIDE * FILM_GRAIN_SIDE * 4);
  for (let y = 0; y < FILM_GRAIN_SIDE; y++) for (let x = 0; x < FILM_GRAIN_SIDE; x++) {
    bytes[(y * FILM_GRAIN_SIDE + x) * 4 + 3] = Math.round((1 - filmGrainHash(x, y)) * 255);
  }
  return bytes;
}

export const filmGrainOpacity = (opacity: number | undefined) => Math.min(Math.max(Number.isFinite(opacity) ? opacity! : 0, 0), 1);
export const filmGrainSize = (scale: number | undefined) => FILM_GRAIN_POINTS * Math.max(Number.isFinite(scale) ? scale! : 1, 0.25);

let tile: string | null | undefined;
export function filmGrainTile(): string | null {
  if (tile !== undefined) return tile;
  tile = null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = FILM_GRAIN_SIDE;
    const context = canvas.getContext("2d");
    if (context) {
      const image = context.createImageData(FILM_GRAIN_SIDE, FILM_GRAIN_SIDE);
      image.data.set(filmGrainAlpha());
      context.putImageData(image, 0, 0);
      tile = canvas.toDataURL("image/png");
    }
  } catch { tile = null; }
  return tile;
}
