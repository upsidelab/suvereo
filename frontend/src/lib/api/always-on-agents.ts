import { BaseApiClient } from "@/lib/api/base.ts";
import {
  AlwaysOnDefinition,
  AlwaysOnEvent,
  AlwaysOnEventType,
  AlwaysOnInstance,
  AlwaysOnInstanceDetail,
  PaginatedResult,
} from "@/lib/types.ts";
import { ApiError } from "@/lib/api-error.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
const toEventType = (e: any): AlwaysOnEventType => ({
  type: e.type,
  inputSchema: e.input_schema,
  defaultPriority: e.default_priority,
  turnMode: e.turn_mode,
});

const toInstance = (i: any): AlwaysOnInstance => ({
  id: i.id,
  agentId: i.agent,
  alwaysOnAgentKey: i.always_on_agent_key,
  ownerId: i.owner,
  ownerEmail: i.owner_email,
  conversationId: i.conversation,
  status: i.status,
  createdAt: i.created_at,
});

const toEvent = (e: any): AlwaysOnEvent => ({
  id: e.id,
  instanceId: e.instance,
  type: e.type,
  input: e.input,
  priority: e.priority,
  status: e.status,
  attempts: e.attempts,
  createdAt: e.created_at,
});

const mapPage = <T, U>(page: PaginatedResult<T>, map: (item: T) => U): PaginatedResult<U> => ({
  ...page,
  results: page.results.map(map),
});

export class AlwaysOnAgentsApiClient extends BaseApiClient {
  private async request(path: string, init?: RequestInit): Promise<any> {
    const response = await this.authenticatedFetch(`${this.apiBase}${path}`, init);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new ApiError(`Always-on agents request failed: ${response.statusText}`, {
        data,
        status: response.status,
      });
    }
    return response.json();
  }

  async listInstances(
    filters: { datasetId?: number; agentId?: number; status?: string },
    page: number = 1
  ): Promise<PaginatedResult<AlwaysOnInstance>> {
    const params = new URLSearchParams({ page: page.toString() });
    if (filters.datasetId) params.set("data_set_id", filters.datasetId.toString());
    if (filters.agentId) params.set("agent_id", filters.agentId.toString());
    if (filters.status) params.set("status", filters.status);
    return mapPage(await this.request(`/api/always-on-agent-instances/?${params}`), toInstance);
  }

  async getInstance(id: number): Promise<AlwaysOnInstanceDetail> {
    const data = await this.request(`/api/always-on-agent-instances/${id}/`);
    return { ...toInstance(data), eventTypes: data.event_types.map(toEventType), eventCounts: data.event_counts };
  }

  async getDefinitions(agentId: number): Promise<AlwaysOnDefinition[]> {
    const data = await this.request(`/api/agents/${agentId}/always-on-agent-definitions/`);
    return data.map((d: any) => ({
      key: d.key,
      name: d.name,
      description: d.description,
      eventTypes: d.event_types.map(toEventType),
    }));
  }

  async startInstance(agentId: number, alwaysOnAgentKey: string): Promise<AlwaysOnInstance> {
    return toInstance(
      await this.request(`/api/agents/${agentId}/always-on-agent-instances/`, {
        method: "POST",
        body: JSON.stringify({ always_on_agent_key: alwaysOnAgentKey }),
      })
    );
  }

  async control(id: number, action: "pause" | "resume" | "terminate"): Promise<AlwaysOnInstance> {
    return toInstance(await this.request(`/api/always-on-agent-instances/${id}/${action}/`, { method: "POST" }));
  }

  async listEvents(
    instanceId: number,
    filters: { status?: string; priority?: string },
    page: number = 1
  ): Promise<PaginatedResult<AlwaysOnEvent>> {
    const params = new URLSearchParams({ page: page.toString() });
    if (filters.status) params.set("status", filters.status);
    if (filters.priority) params.set("priority", filters.priority);
    return mapPage(await this.request(`/api/always-on-agent-instances/${instanceId}/events/?${params}`), toEvent);
  }
}
