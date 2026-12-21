# Mock receiver for the local Passmark demo (loopback only).
# Base image pinned by multi-arch index digest from Docker Hub (python:3.12-alpine at v0.0.5).
FROM python:3.12-alpine@sha256:3ed2b2d6f92e4b4fce1ae0ea0e6759f05799626387ec288962e947565ab7d3dc
WORKDIR /app
COPY mock_receiver.py /app/mock_receiver.py
USER nobody
EXPOSE 9000
CMD ["python3", "/app/mock_receiver.py"]
