ARG BASE_IMAGE=suvereo/sandbox-base
FROM ${BASE_IMAGE}

USER root
RUN pip install --no-cache-dir \
    pandas==2.2.3 \
    numpy==2.1.3 \
    matplotlib==3.9.2 \
    openpyxl==3.1.5 \
    python-docx==1.1.2 \
    pypdf==5.1.0
USER sandbox

ENV MPLBACKEND=Agg \
    MPLCONFIGDIR=/tmp/matplotlib
