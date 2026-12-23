import { ApiError } from "@/lib/api-error.ts";
import { DataSetFormSchema } from "./data-set-form-schema.ts";

const FORM_FIELD_BY_RESPONSE_KEY: Record<string, keyof DataSetFormSchema> = {
  name: "name",
  language_model_provider: "languageModelProvider",
  language_model: "languageModel",
  embedding_provider: "embeddingProvider",
  embedding_model: "embeddingModel",
  embedding_vector_dimensions: "embeddingVectorSize",
  sandbox_provider: "sandboxProvider",
  sandbox_persist_workspace: "sandboxPersistWorkspace",
};

export interface SaveError {
  fields: { name: keyof DataSetFormSchema; message: string }[];
  /** What belongs to no field. */
  message: string | null;
}

function toMessage(value: unknown): string {
  if (Array.isArray(value)) return value.map(String).join(" ");
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

export function readSaveError(error: unknown, fallback: string): SaveError {
  const body = error instanceof ApiError ? error.response.data : null;
  const entries = body && typeof body === "object" ? Object.entries(body) : [];

  const fields = entries
    .filter(([key]) => key in FORM_FIELD_BY_RESPONSE_KEY)
    .map(([key, value]) => ({ name: FORM_FIELD_BY_RESPONSE_KEY[key], message: toMessage(value) }));
  const rest = entries
    .filter(([key]) => !(key in FORM_FIELD_BY_RESPONSE_KEY))
    .map(([, value]) => toMessage(value))
    .join(" ");

  return { fields, message: rest || (fields.length > 0 ? null : fallback) };
}
