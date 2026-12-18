import { tmpdir } from "node:os";
import { join } from "node:path";

const MODEL = "Xenova/paraphrase-multilingual-MiniLM-L12-v2";
const REVISION = "2c4055b12046f11709e9df2c122e59ffbdc2f900";
const DIMENSIONS = 384;
export const CONTENT_EMBEDDING_VERSION = `minilm-multilingual:${REVISION}:q8:v1`;

const normalize = value => value.normalize("NFKC").replace(/\s+/gu, " ").trim();

export function postEmbeddingText({ title, caption, hashtags, content }) {
  // Prioritize short, descriptive fields before the longer script.
  return [title, caption, hashtags.join(" "), content]
    .map(normalize).filter(Boolean).join("\n");
}

let extractor;
async function loadExtractor() {
  const { env, pipeline } = await import("@huggingface/transformers");
  env.allowLocalModels = false;
  env.cacheDir = join(tmpdir(), "nobnob-content-models");
  return pipeline("feature-extraction", MODEL, { revision: REVISION, dtype: "q8", device: "cpu" });
}

export async function embedContent(text, signal) {
  signal?.throwIfAborted();
  extractor ??= loadExtractor().catch(error => {
    extractor = undefined;
    throw error;
  });
  const encode = await extractor;
  signal?.throwIfAborted();
  const output = await encode(normalize(text), { pooling: "mean", normalize: true });
  signal?.throwIfAborted();
  const values = Array.from(output.data);
  if (values.length !== DIMENSIONS || values.some(value => !Number.isFinite(value)) ||
      !values.some(value => value !== 0)) {
    throw new Error("Invalid content embedding");
  }
  return `[${values.join(",")}]`;
}
