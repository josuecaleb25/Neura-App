import { bundledUrl, type IntegratedModel } from "./integratedModels";
import { readCustomBlob, type CustomModel } from "./customModelStore";

export type ModelRecord = IntegratedModel | CustomModel;

export type Prediction = { label: string; confidence: number };
export type ModelOutcome = { model: ModelRecord; predictions: Prediction[]; error?: string; failure?: "load" | "predict" };
export type InferenceStage = "preparing" | "loading-model" | "identifying";

type Tensorflow = typeof import("@tensorflow/tfjs");
type Loaded = { model: import("@tensorflow/tfjs").LayersModel; labels: string[]; imageSize: number };
const MAX_CACHED_MODELS = 2;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

class ImageInferenceService {
  private tensorflow: Tensorflow | null = null;
  private cache = new Map<string, Loaded>();
  private tail: Promise<void> = Promise.resolve();

  private async tf(): Promise<Tensorflow> {
    if (!this.tensorflow) {
      const tf = await import("@tensorflow/tfjs");
      try {
        const webgl = await tf.setBackend("webgl");
        if (!webgl) await tf.setBackend("cpu");
      } catch { await tf.setBackend("cpu"); }
      await tf.ready();
      this.tensorflow = tf;
    }
    return this.tensorflow;
  }

  private async load(record: ModelRecord): Promise<Loaded> {
    const previous = this.cache.get(record.id);
    if (previous) {
      this.cache.delete(record.id);
      this.cache.set(record.id, previous);
      return previous;
    }
    const tf = await this.tf();
    let metadata: unknown;
    if (record.origin === "imported") metadata = JSON.parse(await (await readCustomBlob(record.metadataPath)).text());
    else {
      const metadataResponse = await fetch(bundledUrl(record.metadataPath));
      if (!metadataResponse.ok) throw new Error("No se pudo leer metadata.json.");
      metadata = await metadataResponse.json();
    }
    if (!metadata || typeof metadata !== "object" || !Array.isArray((metadata as { labels?: unknown }).labels)) throw new Error("Las etiquetas del modelo no son válidas.");
    const labels = (metadata as { labels: unknown[] }).labels;
    if (!labels.length || labels.some((label) => typeof label !== "string" || !label.trim())) throw new Error("Las etiquetas del modelo están vacías o dañadas.");
    const imageSize = (metadata as { imageSize?: unknown }).imageSize ?? 224;
    if (typeof imageSize !== "number" || !Number.isInteger(imageSize) || imageSize < 32 || imageSize > 1024) throw new Error("El tamaño de entrada del modelo no es válido.");
    const model = record.origin === "imported"
      ? await tf.loadLayersModel(tf.io.browserFiles([
        new File([await readCustomBlob(record.modelPath)], "model.json", { type: "application/json" }),
        ...await Promise.all(record.weightPaths.map(async (path) => new File([await readCustomBlob(path)], path.split("/").pop() ?? "weights.bin"))),
      ]))
      : await tf.loadLayersModel(bundledUrl(record.modelPath));
    const input = model.inputs[0]?.shape;
    const output = model.outputs[0]?.shape;
    if (model.inputs.length !== 1 || model.outputs.length !== 1 || !input || input[1] !== imageSize || input[2] !== imageSize || input[3] !== 3 || !output || output[output.length - 1] !== labels.length) {
      model.dispose();
      throw new Error("La forma del modelo no coincide con sus etiquetas.");
    }
    const loaded: Loaded = { model, labels: labels as string[], imageSize };
    while (this.cache.size >= MAX_CACHED_MODELS) {
      const oldest = this.cache.keys().next().value;
      if (!oldest) break;
      this.cache.get(oldest)?.model.dispose();
      this.cache.delete(oldest);
    }
    this.cache.set(record.id, loaded);
    return loaded;
  }

  private async decode(file: File): Promise<{ image: HTMLImageElement; close: () => void }> {
    if (!file.type.startsWith("image/") || file.size === 0 || file.size > MAX_IMAGE_BYTES) throw new Error("Selecciona una imagen válida de hasta 20 MB.");
    const url = URL.createObjectURL(file);
    const image = new Image();
    try {
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("No se pudo decodificar la imagen."));
        image.src = url;
      });
      if (!image.naturalWidth || !image.naturalHeight) throw new Error("No se pudo decodificar la imagen.");
      if (image.naturalWidth * image.naturalHeight > 32_000_000) throw new Error("La imagen supera el límite de 32 megapíxeles.");
      return { image, close: () => URL.revokeObjectURL(url) };
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }

  private async predict(loaded: Loaded, image: HTMLImageElement): Promise<Prediction[]> {
    const tf = await this.tf();
    const size = loaded.imageSize;
    const scale = size / Math.min(image.naturalWidth, image.naturalHeight);
    const width = Math.ceil(image.naturalWidth * scale);
    const height = Math.ceil(image.naturalHeight * scale);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No hay un lienzo disponible para preparar la imagen.");
    context.drawImage(image, -Math.trunc((width - size) / 2), -Math.trunc((height - size) / 2), width, height);
    // Equivalent to Teachable Machine image's center crop and [-1, 1] capture.
    const input = tf.tidy(() => tf.browser.fromPixels(canvas).toFloat().div(127).sub(1).expandDims(0));
    let output: import("@tensorflow/tfjs").Tensor | null = null;
    try {
      const predicted = loaded.model.predict(input);
      if (Array.isArray(predicted)) throw new Error("El modelo devolvió varias salidas incompatibles.");
      output = predicted;
      const values = await output.data();
      if (values.length !== loaded.labels.length) throw new Error("La salida del modelo no coincide con sus etiquetas.");
      if (Array.from(values).some((value) => !Number.isFinite(value) || value < 0 || value > 1)) throw new Error("El modelo devolvió puntuaciones inválidas.");
      return loaded.labels.map((label, index) => ({ label, confidence: values[index] }));
    } finally {
      input.dispose();
      output?.dispose();
      canvas.width = canvas.height = 0;
    }
  }

  classify(file: File, records: readonly ModelRecord[], signal: AbortSignal, onStage: (stage: InferenceStage) => void, onOutcome: (outcome: ModelOutcome) => void): Promise<void> {
    const work = this.tail.then(async () => {
      if (signal.aborted) return;
      onStage("preparing");
      const decoded = await this.decode(file);
      try {
        for (const record of records) {
          if (signal.aborted) break;
          onStage("loading-model");
          let failure: "load" | "predict" = "load";
          try {
            let loaded = await this.load(record);
            if (signal.aborted) break;
            onStage("identifying");
            failure = "predict";
            await (await this.tf()).nextFrame();
            let predictions: Prediction[];
            try { predictions = await this.predict(loaded, decoded.image); }
            catch (error) {
              const tf = await this.tf();
              if (tf.getBackend() !== "webgl") throw error;
              for (const entry of this.cache.values()) entry.model.dispose();
              this.cache.clear();
              await tf.setBackend("cpu");
              await tf.ready();
              loaded = await this.load(record);
              predictions = await this.predict(loaded, decoded.image);
            }
            if (!signal.aborted) onOutcome({ model: record, predictions });
          } catch (error) {
            if (!signal.aborted) onOutcome({ model: record, predictions: [], failure, error: error instanceof Error ? error.message : "No se pudo utilizar el modelo." });
          }
        }
      } finally { decoded.close(); }
    });
    this.tail = work.then(() => undefined, () => undefined);
    return work;
  }

  forgetModel(id: string): void {
    this.tail = this.tail.then(() => {
      this.cache.get(id)?.model.dispose();
      this.cache.delete(id);
    }, () => undefined);
  }
}

export const imageInference = new ImageInferenceService();
