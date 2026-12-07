from sandboxd import settings
from sandboxd.server import SandboxDaemon


def main() -> None:
    with SandboxDaemon(settings.SOCKET_PATH, settings.WORK_DIR, settings.RUN_DIR) as daemon:
        daemon.serve_forever()


if __name__ == "__main__":
    main()
