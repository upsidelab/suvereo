import { JsonSchema } from "@/lib/json-schema.ts";

export interface PaginatedResult<T> {
  results: T[];
  count: number;
  next?: string | null;
  previous?: string | null;
}

export type EntityType = {
  slug: string;
  label: string;
  fields: { name: string; label: string }[];
};

export type IntegrationType = {
  type: string;
  name: string;
  integration_type_name: string;
  syncable: boolean;
  provides_tools: boolean;
  supports_oauth: boolean;
  oauth_field: string;
  oauth_refresh_field: string;
  config_schema: JsonSchema;
};

export type Integration = {
  id: number;
  dataset: number;
  type: string;
  name: string;
  /** Null when the plugin of its type isn't installed. */
  integration_type_name: string | null;
  syncable: boolean;
  provides_tools: boolean;
  /** Its sign-in has expired and can't be renewed. */
  needs_reconnect: boolean;
  configurable: boolean;
  config: Record<string, unknown>;
  config_schema: JsonSchema;
  created_at: string;
  updated_at: string;
};

export type DataSet = {
  id: number | undefined;
  name: string;
  languageModelProvider: string;
  languageModel: string;
  embeddingProvider: string;
  embeddingModel: string;
  embeddingVectorSize: number;
  sandboxProvider: string;
  sandboxPersistWorkspace: boolean;
  permissions: string[];
}

export type RoleHeld = {
  name: string;
  dataSet: { id: number; name: string } | null;
}

export type Account = {
  email: string;
  firstName: string;
  lastName: string;
  isAdmin: boolean;
  roles: RoleHeld[];
  permissions: string[];
  /** An email address, or the name of a team or channel. */
  supportContact: string | null;
}

export type User = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  isAdmin: boolean;
}

export type Agent = {
  id: number;
  name: string;
  description: string;
  agent_type: string;
  agent_type_name: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  corrupted: boolean;
};

/** An agent in the list of its workspace. */
export type ListedAgent = Agent & {
  /** Null when it was never used. */
  last_activity_at: string | null;
};

interface ConversationBase {
  id: number;
  started_at: string;
  summary: string | null;
  agent: Agent;
  user_email: string;
  user_first_name: string;
  user_last_name: string;
  /** Whether a person or a service account started it. */
  origin: "panel" | "api";
}

export interface ConversationListItem extends ConversationBase {
  last_activity_at: string;
}

export interface Conversation extends ConversationBase {
  data_set_id: number;
  history: Message[];
  is_execution_conversation: boolean;
  /** The run it belongs to, for people who can open that run. */
  agentic_execution_id: number | null;
}

/** An agent that has conversations here, deleted ones included. */
export interface ConversationAgent {
  id: number;
  name: string;
  deleted_at: string | null;
}

export type Message = {
  id: number;
  type: "human" | "ai" | "notice" | "intermediate_step" | "file" | "event";
  text: string;
  file_name: string | null;
  file_type: string | null;
  /** Empty once the file was cleaned up, like its source. */
  file_id: number | null;
  file_source: "user" | "agent" | null;
}

export type ServiceAccount = {
  id: number;
  email: string;
  isActive: boolean;
  isAdmin: boolean;
  dateCreated: string;
};

export type GlobalRoleOption = {
  id: number;
  name: string;
  description: string;
};

export type GlobalRoleDetail = {
  id: number;
  name: string;
  description: string;
  permissions: string[];
};

export type GlobalRoleMember = {
  id: number;
  email: string;
  isServiceAccount: boolean;
};

export type GroupOption = {
  id: number;
  name: string;
  description: string;
  memberCount: number;
  globalRoleCount: number;
  dataSetRoleCount: number;
};

export type GroupDetail = GroupOption & {
  globalRoles: GlobalRoleOption[];
};

export type GroupMember = GlobalRoleMember;

export type DataSetRoleOption = {
  id: number;
  name: string;
  description: string;
};

export type DataSetRoleDetail = {
  id: number;
  name: string;
  description: string;
  permissions: string[];
};

export type DataSetMemberRoleAssignment = {
  id: number;
  role: DataSetRoleOption;
  user: GlobalRoleMember;
};

export type DataSetGroupRoleAssignment = {
  id: number;
  role: DataSetRoleOption;
  group: GroupOption;
};

export type DataSetAccess = {
  members: DataSetMemberRoleAssignment[];
  groups: DataSetGroupRoleAssignment[];
};

export type ProvidersConfig = {
  languageModelProviders: string[];
  embeddingProviders: string[];
  sandboxProviders: string[];
  /** Undefined when the server doesn't name them. */
  readyMadeAgents?: string[];
}

export type EmbeddingModelsConfig = {
  models: string[];
  vectorSizeConstraints: Record<string, number[]>;
}

export type TypeInfo = {
  container: string | null;
  inner_type?: string | TypeInfo;
  key_type?: string;
  value_type?: string;
  nullable?: boolean;
};

export type ExtraArgDetail = {
  type: TypeInfo;
  description?: string | null;
  title?: string | null;
  required?: boolean;
};

export type ToolConfigSchema = {
  title: string;
  used_by: string[];
  fields: Record<string, ExtraArgDetail>;
};

export type AgentConfig = {
  agent_args?: Record<string, unknown>;
  prompt_input?: Record<string, unknown>;
  tools?: Record<string, Record<string, unknown>>;
};

/** Empty when the plugin of the agent's type isn't installed. */
export type AgentConfigSchema = {
  agent_args?: Record<string, ExtraArgDetail>;
  prompt_input?: Record<string, ExtraArgDetail>;
  tools?: Record<string, ToolConfigSchema>;
};

export type ConversationFile = {
  id: number;
  filename: string;
  file_url: string;
  content_type: string;
};

export type AgenticExecutionStatus = 'pending' | 'in_progress' | 'finished' | 'failed';

export type AgenticExecution = {
  id: number;
  dataset_id: number;
  agent: number;
  user_email: string;
  user_first_name: string;
  user_last_name: string;
  /** Whether a person or a service account started it. */
  origin: 'panel' | 'api';
  execution_key: string;
  execution_name: string;
  conversation: number;
  status: AgenticExecutionStatus;
  input: Record<string, unknown>;
  result: Record<string, unknown> | null;
  failure_code: string | null;
  failure_explanation: string | null;
  celery_task_id: string | null;
  started_at: string;
  finished_at: string | null;
  duration_seconds: number | null;
};

export type AgenticExecutionStep = {
  tool_name: string;
  /** What the agent wrote before the call; often empty. */
  text: string;
  /** When the answer it belongs to was saved, not when the tool ran. */
  created_at: string;
};

export type AgenticExecutionDetail = AgenticExecution & {
  files: ConversationFile[];
  steps: AgenticExecutionStep[];
  has_conversation_messages: boolean;
};

export type ExecutionDefinition = {
  key: string;
  name: string;
  description: string | null;
  input_schema: Record<string, unknown>;
};

export type ToolProvidingIntegrationOption = {
  id: number;
  name: string;
};

export type AgentDetails = {
  id: number;
  name: string;
  description: string;
  file_upload: boolean;
  sandbox_enabled: boolean;
  tool_providing_integrations: number[];
  config: AgentConfig;
  config_schema: AgentConfigSchema;
  dataset: number;
  agent_type: string;
  agent_type_name: string;
  created_at: string;
  updated_at: string;
};

export type AlwaysOnInstanceStatus = 'running' | 'paused' | 'terminated';

export type AlwaysOnInstance = {
  id: number;
  agentId: number;
  alwaysOnAgentKey: string;
  ownerId: number;
  ownerEmail: string;
  conversationId: number;
  status: AlwaysOnInstanceStatus;
  createdAt: string;
};

export type AlwaysOnEventType = {
  type: string;
  inputSchema: Record<string, unknown>;
  defaultPriority: AlwaysOnEventPriority;
  turnMode: string;
};

export type AlwaysOnEventCounts = {
  pending: number;
  in_progress: number;
  finished: number;
  failed: number;
};

export type AlwaysOnInstanceDetail = AlwaysOnInstance & {
  eventTypes: AlwaysOnEventType[];
  eventCounts: AlwaysOnEventCounts;
};

export type AlwaysOnEventPriority = 'low' | 'normal' | 'high';
export type AlwaysOnEventStatus = 'pending' | 'in_progress' | 'finished' | 'failed';

export type AlwaysOnEvent = {
  id: number;
  instanceId: number;
  type: string;
  input: Record<string, unknown>;
  priority: AlwaysOnEventPriority;
  status: AlwaysOnEventStatus;
  attempts: number;
  createdAt: string;
};

export type AlwaysOnDefinition = {
  key: string;
  name: string;
  description: string | null;
  eventTypes: AlwaysOnEventType[];
};
