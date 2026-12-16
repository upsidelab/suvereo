# suvereo-common

The contracts every plugin builds against. It is published to PyPI and versioned independently of the server (`pyproject.toml`); the server pins an exact version, so a contract change needs a version bump and a matching pin in `server/pyproject.toml`.

Public interfaces here carry docstrings (purpose, parameters, return values). Python code conventions are in `server/AGENTS.md` ("Code conventions"); they apply here too.

## Contents (`suvereo_common/`)

- `agents/`, `builder/`, `injectors/` — `BaseAgent`, agent builder, dependency injection of retrievers, connectors and memory
- `registry/` — base registries for agents, language models and embedding providers
- `tools/` — `BaseTool`, `BaseFunctionTool`, `BaseLLMTool`, `BaseAgentTool`
- `repositories/`, `entities/` — repository bases and entity contracts for data access
- `retrievers/`, `indexing/` — retrieval and vector-store contracts, indexing pipeline contracts
- `integrations/`, `oauth/` — integration plugin bases and OAuth helpers
- `agentic_execution/` — contracts for agentic executions (input, result, status, memory)
- `response_validation/` — validators of LLM responses shared by agentic executions and always-on turns: `BaseResponseValidator`, the validator responses, `find_first_failure` and the `ToolScratchpad` tools record on
- `always_on_agent/` — the always-on contracts: definition (`BaseAlwaysOnAgentDefinition`, which also validates and handles events), event types (`BaseAlwaysOnEventType`), turn modes, the conversation interface and validators
- `sandbox/` — sandbox contracts: `BaseSandbox`, `BaseSandboxProvider`, `BaseSandboxService`, specs, scopes, the provider registry base and `ScopedSandbox` behind `injector.sandbox`. `BaseSandbox` declares the folder layout as class constants (`WORKSPACE`, `OUTPUT_DIR`, `STATE_DIR`) that each provider's sandbox class sets; the provider names that class in `SANDBOX`, and `ScopedSandbox` reads the constants from it through `BaseSandboxService.sandbox_class` without starting a sandbox. A provider ships its own sandbox tools in `TOOLS`; the agent builder adds them when the agent has a sandbox
- `llm/`, `memory/`, `services/`, `callbacks/`, `config/`, `structures/` — LLM, memory and service contracts, Pydantic config models, content structures

## Tests

Tests live in `tests/`; run them with `pytest` from the server's environment (`cd server && poetry run pytest ../plugins/suvereo-common/tests`).
