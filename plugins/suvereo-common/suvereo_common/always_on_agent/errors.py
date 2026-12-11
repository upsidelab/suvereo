class EventTypeNotAcceptedError(Exception):
    """The definition does not accept events of this type."""


class InvalidEventInputError(Exception):
    """The input does not match the event type's ``INPUT_TYPE``.

    ``errors`` lists what is wrong, as pydantic reports it.
    """

    def __init__(self, errors: list[dict]) -> None:
        """Keep the validation errors for the caller to report."""
        super().__init__("Invalid event input.")
        self.errors = errors


class TurnValidationError(Exception):
    """A turn could not produce a response its event type's validators accept."""
