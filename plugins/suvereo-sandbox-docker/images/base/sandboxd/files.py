import contextlib
import hashlib
import os


def put_file(path: str, content: bytes) -> None:
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "wb") as file:
        file.write(content)


def get_file(path: str) -> bytes:
    with open(path, "rb") as file:
        return file.read()


def list_files(path: str) -> list[dict]:
    if not os.path.isdir(path):
        raise FileNotFoundError(f"No such directory: {path}")
    files = []
    for directory, _, names in os.walk(path):
        for name in names:
            file_path = os.path.join(directory, name)
            if os.path.isfile(file_path) and not os.path.islink(file_path):
                with contextlib.suppress(OSError):
                    files.append({"path": file_path, "size": os.path.getsize(file_path), "sha256": _sha256(file_path)})
    return sorted(files, key=lambda file: file["path"])


def _sha256(path: str) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as file:
        for chunk in iter(lambda: file.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()
