import { BaseApiClient } from "@/lib/api/base.ts";
import { ensureOk } from "@/lib/api-error.ts";
import { EmbeddingModelsConfig, ProvidersConfig } from "@/lib/types.ts";

type ProvidersConfigResponse = {
  language_model_providers: string[];
  embedding_providers: string[];
  sandbox_providers: string[];
  ready_made_agents?: string[];
};

type EmbeddingModelsConfigResponse = {
  models: string[];
  vector_size_constraints: Record<string, number[]>;
};

export class ConfigApiClient extends BaseApiClient {
  async getAvailableProviders(): Promise<ProvidersConfig> {
    const response = await this.authenticatedFetch(`${this.apiBase}/api/config`);
    await ensureOk(response);
    const result = await response.json() as ProvidersConfigResponse;

    return {
      embeddingProviders: result.embedding_providers,
      languageModelProviders: result.language_model_providers,
      sandboxProviders: result.sandbox_providers,
      readyMadeAgents: result.ready_made_agents,
    };
  }

  async getLanguageModelsForProvider(name: string): Promise<string[]> {
    const response = await this.authenticatedFetch(`${this.apiBase}/api/config/language_model_providers/${name}`);
    await ensureOk(response);
    return await response.json() as string[];
  }

  async getEmbeddingModelsForProvider(name: string): Promise<EmbeddingModelsConfig> {
    const response = await this.authenticatedFetch(`${this.apiBase}/api/config/embedding_providers/${name}`);
    await ensureOk(response);
    const result = await response.json() as EmbeddingModelsConfigResponse;

    return {
      models: result.models,
      vectorSizeConstraints: result.vector_size_constraints,
    };
  }
}
