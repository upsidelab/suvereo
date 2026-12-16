import asyncio
from datetime import datetime

from suvereo_common.agentic_execution.memory import ToolScratchpad
from suvereo_common.integrations import BaseToolProvidingIntegration

from account.models import User
from agent.conversation.services.conversation_file_message_service import ConversationFileMessageService
from agent.core.agents.agent_config_resolver import AgentConfigResolver
from agent.core.agents.chat_config_resolver import ChatConfigResolver
from agent.core.agents.config_overrides import AgentConfigOverrides
from agent.core.registries.agents.agent_registry import AgentRegistry
from agent.models import Conversation, Message
from agent.models.agent import Agent
from catalog.models import DataSet


class ConversationManager:
    DEFAULT_ERROR_MESSAGE = "We couldn't process your request at this time"

    def get_answer(
        self,
        conversation: Conversation,
        question_message: str,
        streaming: bool,
        tool_scratchpad: ToolScratchpad | None = None,
        config_resolver: AgentConfigResolver | None = None,
        overrides: AgentConfigOverrides | None = None,
    ) -> str:
        config_resolver = config_resolver or ChatConfigResolver()
        if self._should_answer_asynchronously(conversation, config_resolver, overrides):
            return asyncio.run(
                self._get_answer_async(
                    conversation, question_message, streaming, tool_scratchpad, config_resolver, overrides
                )
            )

        agent = AgentRegistry().get_conversation_agent(
            conversation,
            streaming,
            tool_scratchpad=tool_scratchpad,
            config_resolver=config_resolver,
            overrides=overrides,
        )
        return agent.get_answer(question_message)

    def _should_answer_asynchronously(
        self,
        conversation: Conversation,
        config_resolver: AgentConfigResolver,
        overrides: AgentConfigOverrides | None = None,
    ) -> bool:
        resolver_class = (
            overrides and overrides.integration_plugin_resolver
        ) or config_resolver.defaults().integration_plugin_resolver
        if resolver_class is None:
            return False
        return resolver_class().has_any_for_agent(conversation.agent_id, BaseToolProvidingIntegration)

    async def _get_answer_async(
        self,
        conversation: Conversation,
        question_message: str,
        streaming: bool,
        tool_scratchpad: ToolScratchpad | None,
        config_resolver: AgentConfigResolver,
        overrides: AgentConfigOverrides | None = None,
    ) -> str:
        agent = await AgentRegistry().aget_conversation_agent(
            conversation,
            streaming,
            tool_scratchpad=tool_scratchpad,
            config_resolver=config_resolver,
            overrides=overrides,
        )
        return await agent.aget_answer(question_message)

    def create_conversation(self, user_id: int, agent_id: int) -> Conversation:
        user = User.objects.get(id=user_id)
        agent = Agent.objects.get(id=agent_id)

        return Conversation.objects.create(
            started_at=datetime.now(),
            user=user,
            data_set=agent.dataset,
            agent=agent,
        )

    def get_conversation(self, user_id: int, data_set_id: int, conversation_id: int) -> Conversation:
        user = User.objects.get(id=user_id)
        data_set = DataSet.objects.get(id=data_set_id)
        return Conversation.objects.select_related("agent").get(id=conversation_id, data_set=data_set, user=user)

    def respond_to_user_message(
        self, conversation_id: int, data_set_id: int, user_id: int, message: str, streaming: bool
    ) -> Message:
        conversation = self.get_conversation(user_id=user_id, data_set_id=data_set_id, conversation_id=conversation_id)

        # Set the conversation summary if it's the first message
        if not conversation.summary:
            conversation.summary = message
            conversation.save()

        self.get_answer(conversation, message, streaming)
        return conversation.messages.exclude(type=Message.MessageType.FILE).order_by("created_at").last()


    def record_error(self, conversation_id: int, user_id: int, data_set_id: int, error: Exception) -> None:
        conversation = self.get_conversation(user_id=user_id, data_set_id=data_set_id, conversation_id=conversation_id)
        user_message = conversation.messages.order_by("-created_at").first()
        user_message.answer_failed = True
        user_message.save()
        Message.objects.create(
            conversation=conversation,
            created_at=datetime.now(),
            type=Message.MessageType.NOTICE,
            text=self.DEFAULT_ERROR_MESSAGE,
            answer_failed=True,
        )
        ConversationFileMessageService.create_for_new_agent_files(conversation.id, answer_failed=True)
