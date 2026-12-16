FROM python:3.12-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends tini \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --uid 1000 --no-create-home --home-dir /tmp sandbox \
    && mkdir /workspace \
    && chown sandbox:sandbox /workspace

COPY sandboxd /opt/sandboxd/sandboxd
COPY --chmod=755 sandboxctl /usr/local/bin/sandboxctl

USER sandbox
WORKDIR /workspace
ENV HOME=/tmp

ENTRYPOINT ["tini", "--", "env", "PYTHONPATH=/opt/sandboxd", "python3", "-s", "-P", "-m", "sandboxd"]
