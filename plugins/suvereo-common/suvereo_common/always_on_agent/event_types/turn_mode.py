from enum import StrEnum


class TurnMode(StrEnum):
    """How a turn runs: ``SILENT`` turns reach people only through tools, ``CONVERSATIONAL`` turns reply to them."""

    SILENT = "silent"
    CONVERSATIONAL = "conversational"
