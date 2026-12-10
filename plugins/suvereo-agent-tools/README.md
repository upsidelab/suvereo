# Suvereo Agent Tools

This package includes shared tool implementations for building Suvereo agents.

Sandbox tools: `BaseSandboxTool`, `BaseRunShellTool` and `BaseRunPythonTool` run code through `injector.sandbox` and send new files in the sandbox's output folder to the user. They hold no OS commands or paths; a sandbox provider subclasses them, sets `SANDBOX` to its sandbox class and writes the `DESCRIPTION`.
