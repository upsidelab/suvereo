class EventTypeNotAcceptedError(Exception):
    """The definition does not accept events of this type."""


class InvalidEventPayloadError(Exception):
    """The payload does not match the event type's ``PAYLOAD_SCHEMA``.

    ``errors`` lists what is wrong, as pydantic reports it.
    """

    def __init__(self, errors: list[dict]) -> None:
        """Keep the validation errors for the caller to report."""
        super().__init__("Invalid event payload.")
        self.errors = errors


class TurnValidationError(Exception):
    """A turn could not produce a response its event type's validators accept."""
