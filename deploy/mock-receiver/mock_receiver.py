#!/usr/bin/env python3
"""Passmark mock receiver — stdlib only, no dependencies.

Stands in for an external destination during the local demo (for example the
"effect connector" a teacher would add after the approval node).

Privacy by design:
  * request bodies are hashed (sha256) and then discarded — never stored, echoed or logged;
  * only metadata (id, time, method, path, byte count, sha256, JSON top-level keys) is kept;
  * the ring buffer holds the last 50 receipts in memory and is lost on restart.

Endpoints
  GET  /health   -> {"ok": true}
  POST /inbox    -> records metadata for a JSON body (<= 64 KiB), returns 202 + receipt
  GET  /inbox    -> {"count": n, "receipts": [...]}
  DELETE /inbox  -> clears the ring buffer

Environment: MOCK_BIND (default 127.0.0.1), MOCK_PORT (default 9000).
The compose file publishes the port on 127.0.0.1 only.
"""
import hashlib
import json
import os
import threading
import time
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MAX_BYTES = 64 * 1024
MAX_RECEIPTS = 50
_RECEIPTS = deque(maxlen=MAX_RECEIPTS)
_LOCK = threading.Lock()
_SEQ = 0


def _record(method, path, length, digest, keys):
    global _SEQ
    with _LOCK:
        _SEQ += 1
        receipt = {
            "id": f"rcpt-{_SEQ}",
            "receivedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "method": method,
            "path": path,
            "bytes": length,
            "sha256": digest,
            "jsonKeys": keys,
        }
        _RECEIPTS.append(receipt)
        return receipt


class Handler(BaseHTTPRequestHandler):
    server_version = "PassmarkMock/1.0"

    def log_message(self, fmt, *args):  # never log bodies or headers
        return

    def _send(self, code, payload, extra=None):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/health":
            return self._send(200, {"ok": True, "service": "passmark-mock-receiver"})
        if path == "/inbox":
            with _LOCK:
                receipts = list(_RECEIPTS)
            return self._send(200, {"count": len(receipts), "receipts": receipts})
        return self._send(404, {"error": "NOT_FOUND"})

    def do_DELETE(self):
        if self.path.split("?", 1)[0] != "/inbox":
            return self._send(404, {"error": "NOT_FOUND"})
        with _LOCK:
            _RECEIPTS.clear()
        return self._send(200, {"cleared": True})

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if path != "/inbox":
            return self._send(404, {"error": "NOT_FOUND"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self._send(400, {"error": "BAD_LENGTH"})
        if length > MAX_BYTES:
            # drain nothing further; close the connection so the client stops sending
            self.close_connection = True
            return self._send(413, {"error": "PAYLOAD_TOO_LARGE", "maxBytes": MAX_BYTES})
        raw = self.rfile.read(length) if length > 0 else b""
        try:
            parsed = json.loads(raw.decode("utf-8")) if raw else None
        except (UnicodeDecodeError, json.JSONDecodeError):
            return self._send(400, {"error": "INVALID_JSON"})
        keys = sorted(parsed.keys()) if isinstance(parsed, dict) else []
        digest = hashlib.sha256(raw).hexdigest()
        receipt = _record("POST", path, len(raw), digest, keys)
        # Deliberately do NOT echo the body back.
        return self._send(202, {"accepted": True, "receipt": receipt})


def main():
    host = os.environ.get("MOCK_BIND", "127.0.0.1")
    port = int(os.environ.get("MOCK_PORT", "9000"))
    server = ThreadingHTTPServer((host, port), Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
