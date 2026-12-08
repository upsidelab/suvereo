from drf_yasg.utils import swagger_auto_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from agent.always_on_agent.serializers import (
    AlwaysOnAgentDefinitionSerializer,
)
from agent.always_on_agent.services import (
    AlwaysOnAgentService,
)
from agent.always_on_agent.views.access import enforce_create_access


class AlwaysOnAgentDefinitionsView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        operation_description="List the always-on definitions of the agent, with the event types each accepts and "
        "their input JSON schemas.",
        responses={
            200: AlwaysOnAgentDefinitionSerializer(many=True),
            403: "Forbidden — caller can see the agent's data set but cannot create instances on it.",
            404: "Not Found — agent does not exist, or the caller has no access to its data set.",
        },
    )
    def get(self, request: Request, agent_id: int) -> Response:
        agent = enforce_create_access(self, agent_id)
        return Response(
            AlwaysOnAgentDefinitionSerializer(AlwaysOnAgentService().get_definitions(agent), many=True).data
        )
