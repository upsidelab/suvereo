import ast
import contextlib
import json
import os
import signal
import sys
import traceback

running: bool = False


def handle_interrupt(signal_number: int, frame: object) -> None:
    if running:
        raise KeyboardInterrupt


def execute(code: str, namespace: dict) -> int:
    global running
    try:
        tree = ast.parse(code, "<sandbox>")
    except SyntaxError as error:
        traceback.print_exception(type(error), error, None)
        return 1
    last = tree.body.pop() if tree.body and isinstance(tree.body[-1], ast.Expr) else None
    running = True
    try:
        exec(compile(tree, "<sandbox>", "exec"), namespace)
        value = None if last is None else eval(compile(ast.Expression(last.value), "<sandbox>", "eval"), namespace)
        if value is not None:
            sys.stdout.write(f"{value!r}\n")
        return 0
    except SystemExit as error:
        if error.code is None or isinstance(error.code, int):
            return int(error.code or 0)
        sys.stderr.write(f"{error.code}\n")
        return 1
    except KeyboardInterrupt as error:
        traceback.print_exception(type(error), error, error.__traceback__.tb_next)
        return 130
    except BaseException as error:
        traceback.print_exception(type(error), error, error.__traceback__.tb_next)
        return 1
    finally:
        running = False


def run_call(call: dict, namespace: dict, devnull: int) -> int:
    with open(call["script"], encoding="utf-8") as script:
        code = script.read()
    for fd, path in ((1, call["out"]), (2, call["err"])):
        output = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        os.dup2(output, fd)
        os.close(output)
    try:
        return execute(code, namespace)
    finally:
        with contextlib.suppress(OSError):
            sys.stdout.flush()
            sys.stderr.flush()
        os.dup2(devnull, 1)
        os.dup2(devnull, 2)


def main() -> None:
    token = os.environ.pop("SANDBOXD_TOKEN")
    sys.argv = [""]
    sys.path[0] = ""
    signal.signal(signal.SIGINT, handle_interrupt)
    requests = os.fdopen(os.dup(0), "r", encoding="utf-8")
    replies = os.fdopen(os.dup(1), "w", encoding="utf-8")
    devnull = os.open(os.devnull, os.O_RDWR)
    os.dup2(devnull, 0)
    namespace = {"__name__": "__main__"}
    for line in requests:
        exit_code = run_call(json.loads(line), namespace, devnull)
        replies.write(f"{token} {exit_code}\n")
        replies.flush()


if __name__ == "__main__":
    main()
