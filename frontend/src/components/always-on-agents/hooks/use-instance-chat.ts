import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AlwaysOnEvent, AlwaysOnInstanceStatus, AlwaysOnTurn } from "@/lib/types.ts";
import { ChatItem, compileChatHistory, USER_MESSAGE_TYPE } from "@/components/always-on-agents/chat-history.ts";

const api = new ApiClient(authenticationProviderInstance);
const POLL_MS = 3000;
const HISTORY_SIZE = 200;

const isSettled = (event: AlwaysOnEvent) => event.status === "finished" || event.status === "failed";

export function useInstanceChat(instanceId: number, instanceStatus: AlwaysOnInstanceStatus) {
  const [events, setEvents] = useState<AlwaysOnEvent[]>([]);
  const [turns, setTurns] = useState<Map<number, AlwaysOnTurn[]>>(new Map());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const settledTurns = useRef<Map<number, AlwaysOnTurn[]>>(new Map());

  const refresh = useCallback(async (): Promise<AlwaysOnEvent[]> => {
    const page = await api.alwaysOnAgents().listEvents(instanceId, {}, 1, HISTORY_SIZE);
    const fetched = page.results;

    const missing = fetched
      .filter(event => event.type === USER_MESSAGE_TYPE && event.status !== "pending")
      .filter(event => !settledTurns.current.has(event.id))
      .map(event => event.id);
    const fetchedTurns = missing.length ? await api.alwaysOnAgents().listTurns(instanceId, missing) : [];

    const byEvent = new Map<number, AlwaysOnTurn[]>();
    for (const turn of fetchedTurns) byEvent.set(turn.eventId, [...(byEvent.get(turn.eventId) ?? []), turn]);
    for (const event of fetched) {
      if (isSettled(event) && byEvent.has(event.id)) settledTurns.current.set(event.id, byEvent.get(event.id)!);
    }

    const merged = new Map(settledTurns.current);
    for (const [eventId, eventTurns] of byEvent) if (!merged.has(eventId)) merged.set(eventId, eventTurns);

    setEvents(fetched);
    setTurns(merged);
    setLoaded(true);
    setError(null);
    return fetched;
  }, [instanceId]);

  const hasActiveEvents = events.some(event => event.status === "pending" || event.status === "in_progress");
  const shouldPoll = !loaded || (instanceStatus === "running" && hasActiveEvents)
    || events.some(event => event.status === "in_progress");

  useEffect(() => {
    settledTurns.current = new Map();
    setLoaded(false);
    setEvents([]);
    setTurns(new Map());
  }, [instanceId]);

  useEffect(() => {
    if (!shouldPoll) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        await refresh();
      } catch {
        if (active) setError("Could not load the conversation.");
      }
      if (active) timer = setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [shouldPoll, refresh]);

  const send = useCallback(async (text: string) => {
    await api.alwaysOnAgents().postEvent(instanceId, USER_MESSAGE_TYPE, { text });
    await refresh();
  }, [instanceId, refresh]);

  const items: ChatItem[] = compileChatHistory(events, turns);
  return { items, loaded, error, send };
}
