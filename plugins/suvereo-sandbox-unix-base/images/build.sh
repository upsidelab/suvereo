#!/bin/sh
set -e
cd "$(dirname "$0")"

BASE_IMAGE="${SANDBOX_BASE_IMAGE:-suvereo/sandbox-base}"
PYTHON_IMAGE="${SANDBOX_PYTHON_IMAGE:-suvereo/sandbox-python}"

docker build -t "$BASE_IMAGE" base
docker build --build-arg BASE_IMAGE="$BASE_IMAGE" -t "$PYTHON_IMAGE" python
