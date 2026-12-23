import { BaseApiClient } from "@/lib/api/base.ts";
import {
  AgenticExecution,
  AgenticExecutionDetail,
  AgenticExecutionStatus,
  ExecutionDefinition,
  PaginatedResult,
} from "@/lib/types.ts";
import { ApiError } from "@/lib/api-error.ts";

export interface AgenticExecutionFilters {
  datasetId?: number;
  agentId?: number;
  statuses?: AgenticExecutionStatus[];
  /** Only the runs the signed-in person started. */
  mine?: boolean;
}

export class AgenticExecutionsApiClient extends BaseApiClient {
  async list(
    filters?: AgenticExecutionFilters,
    page: number = 1,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<AgenticExecution>> {
    const params = new URLSearchParams({ page: page.toString() });
    if (filters?.datasetId) params.set("dataset_id", filters.datasetId.toString());
    if (filters?.agentId !== undefined) params.set("agent_id", filters.agentId.toString());
    if (filters?.statuses?.length) params.set("status", filters.statuses.join(","));
    if (filters?.mine) params.set("mine", "true");
    const response = await this.authenticatedFetch(`${this.apiBase}/api/agentic-executions/?${params}`, { signal });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(`Failed to list agentic executions: ${response.statusText}`, {
        data: errorData,
        status: response.status,
      });
    }
    return await response.json() as PaginatedResult<AgenticExecution>;
  }

  async get(id: number): Promise<AgenticExecutionDetail> {
    const response = await this.authenticatedFetch(`${this.apiBase}/api/agentic-executions/${id}/`);
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(`Failed to fetch agentic execution: ${response.statusText}`, {
        data: errorData,
        status: response.status,
      });
    }
    return await response.json() as AgenticExecutionDetail;
  }

  async getDefinitions(agentId: number): Promise<ExecutionDefinition[]> {
    const response = await this.authenticatedFetch(`${this.apiBase}/api/agents/${agentId}/agentic-execution-definitions/`);
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(`Failed to fetch execution definitions: ${response.statusText}`, {
        data: errorData,
        status: response.status,
      });
    }
    return await response.json() as ExecutionDefinition[];
  }

  async create(agentId: number, data: { execution_key: string; input: Record<string, unknown>; files?: File[] }): Promise<AgenticExecutionDetail> {
    const { execution_key, input, files } = data;
    let response: Response;

    if (files && files.length > 0) {
      const formData = new FormData();
      formData.append("execution_key", execution_key);
      formData.append("input", JSON.stringify(input));
      files.forEach(file => formData.append("files", file));

      response = await this.authenticatedFetch(`${this.apiBase}/api/agents/${agentId}/agentic-executions/`, {
        method: "POST",
        body: formData,
      });
    } else {
      response = await this.authenticatedFetch(`${this.apiBase}/api/agents/${agentId}/agentic-executions/`, {
        method: "POST",
        body: JSON.stringify({ execution_key, input }),
      });
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(`Failed to create agentic execution: ${response.statusText}`, {
        data: errorData,
        status: response.status,
      });
    }

    return await response.json() as AgenticExecutionDetail;
  }
}
