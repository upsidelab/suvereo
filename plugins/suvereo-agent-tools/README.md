# Suvereo Agent Tools

This package includes shared tool implementations for building Suvereo agents.

Sandbox tools: `RunShellTool` and `RunPythonTool` run code through `injector.sandbox` and send new files in the sandbox's output folder to the user. They hold no OS commands or paths, so any sandbox provider lists them in its `TOOLS` as they are; the output folder in their descriptions comes from the provider's sandbox class. `BaseSandboxTool` is the base for a provider's own sandbox tools.
