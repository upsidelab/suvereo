import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormModal } from "@/components/ui/form-modal";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { AlwaysOnDefinition } from "@/lib/types.ts";
import { ApiError } from "@/lib/api-error.ts";

const api = new ApiClient(authenticationProviderInstance);

interface StartInstanceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function StartInstanceModal({ open, onOpenChange }: StartInstanceModalProps) {
  const { availableAgents, dataSetId } = useApplicationContext()!;
  const navigate = useNavigate();

  const [agentId, setAgentId] = useState("");
  const [definitionKey, setDefinitionKey] = useState("");
  const [definitions, setDefinitions] = useState<AlwaysOnDefinition[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setDefinitionKey("");
    setError(null);
    if (!agentId) {
      setDefinitions([]);
      return;
    }
    setLoading(true);
    api.alwaysOnAgents().getDefinitions(Number(agentId))
      .then(setDefinitions)
      .catch(err => {
        setDefinitions([]);
        if (err instanceof ApiError && [403, 404].includes(err.response.status)) {
          setError("You don't have permission to use this agent.");
        }
      })
      .finally(() => setLoading(false));
  }, [agentId]);

  useEffect(() => {
    if (!open) {
      setAgentId("");
      setDefinitionKey("");
      setDefinitions([]);
      setError(null);
    }
  }, [open]);

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const instance = await api.alwaysOnAgents().startInstance(Number(agentId), definitionKey);
      onOpenChange(false);
      navigate(`/data-sets/${dataSetId}/always-on-agents/${instance.id}`);
    } catch (err) {
      const data = err instanceof ApiError ? err.response.data as Record<string, unknown> : {};
      const keyErrors = Array.isArray(data.always_on_agent_key) ? (data.always_on_agent_key as string[]).join(" ") : null;
      setError(keyErrors ?? (typeof data.detail === "string" ? data.detail : "Something went wrong. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const selected = definitions.find(d => d.key === definitionKey);

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Start Always-On Agent"
      onSubmit={handleSubmit}
      onCancel={() => onOpenChange(false)}
      submitLabel="Start"
      submitting={submitting}
      disabled={!agentId || !definitionKey || loading}
      dependencies={[agentId, definitionKey, definitions, error]}
    >
      {error && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <Label htmlFor="always-on-agent">Agent</Label>
        <Select value={agentId} onValueChange={setAgentId} disabled={availableAgents.length === 0}>
          <SelectTrigger id="always-on-agent">
            <SelectValue placeholder="Select agent" />
          </SelectTrigger>
          <SelectContent>
            {availableAgents.map(a => (
              <SelectItem key={a.id} value={a.id.toString()}>{a.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="always-on-definition">Always-on definition</Label>
        <Select
          value={definitionKey}
          onValueChange={setDefinitionKey}
          disabled={!agentId || loading || definitions.length === 0}
        >
          <SelectTrigger id="always-on-definition">
            <SelectValue placeholder={loading ? "Loading..." : "Select definition"} />
          </SelectTrigger>
          <SelectContent>
            {definitions.map(d => (
              <SelectItem key={d.key} value={d.key}>{d.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {agentId && !loading && definitions.length === 0 && !error && (
          <p className="text-xs text-muted-foreground">This agent offers no always-on definitions.</p>
        )}
        {selected?.description && <p className="text-xs text-muted-foreground">{selected.description}</p>}
      </div>
    </FormModal>
  );
}
