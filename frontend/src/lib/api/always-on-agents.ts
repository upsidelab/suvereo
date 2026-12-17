import { BaseApiClient } from "@/lib/api/base.ts";
import {
  AlwaysOnDefinition,
  AlwaysOnEvent,
  AlwaysOnEventType,
  AlwaysOnInstance,
  AlwaysOnInstanceDetail,
  AlwaysOnOwner,
  AlwaysOnTurn,
  PaginatedResult,
} from "@/lib/types.ts";
import { ApiError } from "@/lib/api-error.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
const toEventType = (e: any): AlwaysOnEventType => ({
  type: e.type,
  inputSchema: e.input_schema,
  defaultPriority: e.default_priority,
});

const toInstance = (i: any): AlwaysOnInstance => ({
  id: i.id,
  agentId: i.agent,
  alwaysOnAgentKey: i.always_on_agent_key,
  createdByUserId: i.created_by_user,
  createdByUserEmail: i.created_by_user_email,
  isOwner: i.is_owner,
  conversationId: i.conversation,
  status: i.status,
  acceptedEventTypes: i.accepted_event_types,
  createdAt: i.created_at,
});

const toOwner = (o: any): AlwaysOnOwner => ({
  userId: o.user,
  email: o.user_email,
  isServiceAccount: o.is_service_account,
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
  finishedAt: e.finished_at,
  eventCountBetweenPreviousOfType: e.event_count_between_previous_of_type,
});

const toTurn = (t: any): AlwaysOnTurn => ({
  id: t.id,
  eventId: t.event,
  status: t.status,
  error: t.error,
  startedAt: t.started_at,
  finishedAt: t.finished_at,
  reply: t.reply,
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

  async listOwners(instanceId: number): Promise<AlwaysOnOwner[]> {
    const data = await this.request(`/api/always-on-agent-instances/${instanceId}/owners/`);
    return data.map(toOwner);
  }

  async addOwner(instanceId: number, userId: number): Promise<Response> {
    return await this.authenticatedFetch(`${this.apiBase}/api/always-on-agent-instances/${instanceId}/owners/`, {
      method: "POST",
      body: JSON.stringify({ user: userId }),
    });
  }

  async removeOwner(instanceId: number, userId: number): Promise<Response> {
    return await this.authenticatedFetch(
      `${this.apiBase}/api/always-on-agent-instances/${instanceId}/owners/${userId}/`,
      { method: "DELETE" }
    );
  }

  async listEvents(
    instanceId: number,
    filters: {
      status?: string;
      priority?: string;
      type?: string;
      ordering?: string;
      eventCountBetweenPreviousOfType?: boolean;
    },
    page: number = 1,
    pageSize?: number
  ): Promise<PaginatedResult<AlwaysOnEvent>> {
    const params = new URLSearchParams({ page: page.toString() });
    if (pageSize) params.set("page_size", pageSize.toString());
    if (filters.type) params.set("type", filters.type);
    if (filters.status) params.set("status", filters.status);
    if (filters.priority) params.set("priority", filters.priority);
    if (filters.ordering) params.set("ordering", filters.ordering);
    if (filters.eventCountBetweenPreviousOfType) params.set("event_count_between_previous_of_type", "true");
    return mapPage(await this.request(`/api/always-on-agent-instances/${instanceId}/events/?${params}`), toEvent);
  }

  async getEvent(instanceId: number, eventId: number): Promise<AlwaysOnEvent> {
    return toEvent(await this.request(`/api/always-on-agent-instances/${instanceId}/events/${eventId}/`));
  }

  async listTurns(instanceId: number, eventIds: number[], pageSize: number = 200): Promise<AlwaysOnTurn[]> {
    const params = new URLSearchParams({ event_ids: eventIds.join(","), page_size: pageSize.toString() });
    const page = await this.request(`/api/always-on-agent-instances/${instanceId}/turns/?${params}`);
    return page.results.map(toTurn);
  }

  async postEvent(instanceId: number, type: string, input: Record<string, unknown>): Promise<AlwaysOnEvent> {
    return toEvent(
      await this.request(`/api/always-on-agent-instances/${instanceId}/events/`, {
        method: "POST",
        body: JSON.stringify({ type, input }),
      })
    );
  }
}
