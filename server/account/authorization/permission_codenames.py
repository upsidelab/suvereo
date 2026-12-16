from enum import StrEnum


class DatasetPermission(StrEnum):
    VIEW = "catalog.view_dataset"
    ADD = "catalog.add_dataset"
    CHANGE = "catalog.change_dataset"
    DELETE = "catalog.delete_dataset"


class AgentPermission(StrEnum):
    VIEW = "agent.view_agent"
    ADD = "agent.add_agent"
    CHANGE = "agent.change_agent"
    DELETE = "agent.delete_agent"


class IntegrationPermission(StrEnum):
    VIEW = "catalog.view_integration"
    ADD = "catalog.add_integration"
    CHANGE = "catalog.change_integration"
    DELETE = "catalog.delete_integration"
    SYNC = "catalog.sync_integration"


class ConversationPermission(StrEnum):
    CONVERSE = "agent.converse"
    VIEW_ALL = "agent.view_conversation"


class AgenticExecutionPermission(StrEnum):
    CREATE = "agent.add_agenticexecution"
    VIEW_ALL = "agent.view_agenticexecution"


class AlwaysOnAgentInstancePermission(StrEnum):
    CREATE = "agent.add_alwaysonagentinstance"
    PUSH_EVENTS = "agent.push_events_alwaysonagentinstance"
    MANAGE = "agent.manage_own_alwaysonagentinstance"
    VIEW_ALL = "agent.view_alwaysonagentinstance"
    MANAGE_ALL = "agent.manage_alwaysonagentinstance"


class UserPermission(StrEnum):
    VIEW = "account.view_user"
    ADD = "account.add_user"
    CHANGE = "account.change_user"


class ServiceAccountPermission(StrEnum):
    VIEW = "account.view_serviceaccount"
    ADD = "account.add_serviceaccount"
    CHANGE = "account.change_serviceaccount"


class GlobalRolePermission(StrEnum):
    VIEW = "account.view_globalrole"
    ADD = "account.add_globalrole"
    CHANGE = "account.change_globalrole"
    DELETE = "account.delete_globalrole"
    ASSIGN = "account.assign_globalrole"


class DatasetRolePermission(StrEnum):
    VIEW = "account.view_datasetrole"
    ADD = "account.add_datasetrole"
    CHANGE = "account.change_datasetrole"
    DELETE = "account.delete_datasetrole"
    ASSIGN = "account.assign_datasetrole"


class UserGroupPermission(StrEnum):
    VIEW = "account.view_usergroup"
    ADD = "account.add_usergroup"
    CHANGE = "account.change_usergroup"
    DELETE = "account.delete_usergroup"
    ASSIGN = "account.assign_usergroup"


class PERMISSIONS:
    DATA_SET = DatasetPermission
    AGENT = AgentPermission
    INTEGRATION = IntegrationPermission
    CONVERSATION = ConversationPermission
    AGENTIC_EXECUTION = AgenticExecutionPermission
    ALWAYS_ON_AGENT_INSTANCE = AlwaysOnAgentInstancePermission
    USER = UserPermission
    SERVICE_ACCOUNT = ServiceAccountPermission
    GLOBAL_ROLE = GlobalRolePermission
    DATA_SET_ROLE = DatasetRolePermission
    GROUP = UserGroupPermission
