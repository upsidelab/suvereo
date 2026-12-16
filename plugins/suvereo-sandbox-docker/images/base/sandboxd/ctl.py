import argparse
import contextlib
import json
import os
import socket
import sys
from typing import BinaryIO

from sandboxd import files, settings


def send(socket_path: str, request: dict) -> dict:
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as connection:
        connection.connect(socket_path)
        connection.sendall(json.dumps(request).encode() + b"\n")
        connection.shutdown(socket.SHUT_WR)
        return json.loads(b"".join(iter(lambda: connection.recv(65536), b"")))


def read_framed(stream: BinaryIO) -> bytes:
    length = int(stream.readline())
    content = stream.read(length)
    if len(content) != length:
        raise ValueError(f"expected {length} bytes on stdin, got {len(content)}")
    return content


def parse_args(argv: list[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="sandboxctl", description="Talk to sandboxd. Input comes on stdin as '<length>\\n<bytes>'."
    )
    commands = parser.add_subparsers(dest="command", required=True)
    for session in ("shell", "python"):
        commands.add_parser(session).add_argument("--timeout", type=float, required=True)
    for command in ("put", "get"):
        commands.add_parser(command).add_argument("path")
    commands.add_parser("list").add_argument("path", nargs="?", default=settings.WORK_DIR)
    commands.add_parser("ping")
    return parser.parse_args(argv)


def run_in_session(args: argparse.Namespace) -> int:
    code = read_framed(sys.stdin.buffer).decode("utf-8")
    response = send(settings.SOCKET_PATH, {"session": args.command, "code": code, "timeout": args.timeout})
    sys.stdout.write(json.dumps(response) + "\n")
    return 2 if "error" in response else 0


def run_file_command(args: argparse.Namespace) -> None:
    if args.command == "put":
        files.put_file(args.path, read_framed(sys.stdin.buffer))
    elif args.command == "get":
        sys.stdout.buffer.write(files.get_file(args.path))
    else:
        sys.stdout.write(json.dumps(files.list_files(args.path)) + "\n")


def ensure_output_dir() -> None:
    with contextlib.suppress(OSError):
        os.makedirs(settings.OUTPUT_DIR, exist_ok=True)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    ensure_output_dir()
    if args.command in ("put", "get", "list"):
        try:
            run_file_command(args)
        except (OSError, ValueError) as error:
            sys.stderr.write(f"sandboxctl: {error}\n")
            return 1
        return 0
    try:
        if args.command == "ping":
            return 0 if send(settings.SOCKET_PATH, {"ping": True}).get("ok") else 2
        return run_in_session(args)
    except OSError as error:
        sys.stderr.write(f"sandboxctl: sandboxd is unreachable: {error}\n")
    except ValueError as error:
        sys.stderr.write(f"sandboxctl: invalid input: {error}\n")
    return 2


if __name__ == "__main__":
    sys.exit(main())
