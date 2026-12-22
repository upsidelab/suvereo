import { z } from "zod";

export const formSchema = z.object({
  name: z.string().trim().min(1),
  languageModelProvider: z.string().min(1),
  languageModel: z.string().min(1),
  embeddingProvider: z.string().min(1),
  embeddingModel: z.string().min(1),
  embeddingVectorSize: z.coerce.number().min(1).max(3072),
  sandboxProvider: z.string(),
  sandboxPersistWorkspace: z.boolean(),
  preconfigureAgents: z.boolean(),
});

export type DataSetFormSchema = z.infer<typeof formSchema>;

export const DEFAULT_VECTOR_SIZE = 512;
const VECTOR_SIZE_ERROR = "Enter a whole number from 1 to 3072.";

export const createFormSchema = formSchema.extend({
  name: z.string().trim().min(1, "Give the workspace a name.").max(30, "Use 30 characters or fewer."),
  languageModelProvider: z.string().min(1, "Choose a provider."),
  languageModel: z.string().min(1, "Choose a model."),
  embeddingProvider: z.string().min(1, "Choose a provider."),
  embeddingModel: z.string().min(1, "Choose a model."),
  embeddingVectorSize: z.coerce.number({ invalid_type_error: VECTOR_SIZE_ERROR })
    .int(VECTOR_SIZE_ERROR).min(1, VECTOR_SIZE_ERROR).max(3072, VECTOR_SIZE_ERROR),
  preconfigureAgents: z.boolean(),
});

export type CreateDataSetFormSchema = z.infer<typeof createFormSchema>;
