from dataclasses import is_dataclass
from typing import Any

from pydantic import BaseModel, Secret, SecretBytes, SecretStr


def has_secret(value: Any) -> bool:
    match value:
        case Secret() | SecretStr() | SecretBytes():
            return True
        case BaseModel():
            sent = {name: field for name, field in type(value).model_fields.items() if name in value.model_fields_set}
            return any(field.exclude or has_secret(getattr(value, name)) for name, field in sent.items())
        case dict():
            return any(map(has_secret, [*value.keys(), *value.values()]))
        case list() | tuple() | set() | frozenset():
            return any(map(has_secret, value))
    return is_dataclass(value) and has_secret(vars(value))
