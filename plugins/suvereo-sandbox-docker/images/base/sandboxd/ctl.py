import argparse
import json
import socket
import sys

from sandboxd import settings


def send(socket_path: str, request: dict) -> dict:
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as connection:
        connection.connect(socket_path)
        connection.sendall(json.dumps(request).encode() + b"\n")
        connection.shutdown(socket.SHUT_WR)
        return json.loads(b"".join(iter(lambda: connection.recv(65536), b"")))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="sandboxctl", description="Run stdin in a persistent sandbox session.")
    parser.add_argument("session", choices=["shell", "python"])
    parser.add_argument("--timeout", type=float, required=True)
    args = parser.parse_args(argv)
    request = {"session": args.session, "code": sys.stdin.read(), "timeout": args.timeout}
    try:
        response = send(settings.SOCKET_PATH, request)
    except (OSError, ValueError) as error:
        sys.stderr.write(f"sandboxctl: sandboxd is unreachable: {error}\n")
        return 2
    sys.stdout.write(json.dumps(response) + "\n")
    return 2 if "error" in response else 0


if __name__ == "__main__":
    sys.exit(main())
