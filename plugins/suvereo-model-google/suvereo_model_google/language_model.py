from google import genai
from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.language_models import BaseLanguageModel
from langchain_google_genai import ChatGoogleGenerativeAI
from suvereo_common.registry.llm import LanguageModelProvider
from suvereo_common.structures import BaseContent, LLMFile
from suvereo_common.utils import prioritize_items

PRIORITIZED_MODELS = ["models/gemini-2.0-flash", "models/gemini-1.5-flash"]
# Models that can't hold a conversation: image, speech, transcription, music and agent products.
NON_CHAT_MODEL_MARKERS = (
    "tts",
    "transcribe",
    "image",
    "nano-banana",
    "lyria",
    "antigravity",
    "computer-use",
    "deep-research",
    "robotics",
)


class GoogleAIImageContent(BaseContent):
    image_url: str


class GoogleAIFileContent(BaseContent):
    mime_type: str
    data: str


class GoogleLanguageModelProvider(LanguageModelProvider):
    NAME = "Google"
    STREAMING_AVAILABLE = False

    def provide_language_model(self, callbacks: list[BaseCallbackHandler] | None = None) -> BaseLanguageModel:
        return ChatGoogleGenerativeAI(model=self._model, callbacks=callbacks)

    def model_name(self) -> str:
        return self._model

    @staticmethod
    def available_models() -> list[str]:
        with genai.Client() as client:
            gemini_models = [
                model.name
                for model in client.models.list()
                if "generateContent" in (model.supported_actions or [])
                and not any(marker in model.name for marker in NON_CHAT_MODEL_MARKERS)
            ]
        return prioritize_items(gemini_models, PRIORITIZED_MODELS)

    @staticmethod
    def prepare_image_object(file_object: LLMFile) -> GoogleAIImageContent:
        image_url = f"data:{file_object.content_type};base64,{file_object.content}"
        return GoogleAIImageContent(
            type="image_url",
            image_url=image_url,
        )

    @staticmethod
    def prepare_file_object(file_object: LLMFile) -> GoogleAIFileContent:
        return GoogleAIFileContent(type="media", data=file_object.content, mime_type=file_object.content_type)
