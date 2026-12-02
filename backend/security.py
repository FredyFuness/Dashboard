"""Security controls for the public, unauthenticated Dashboard API.

These controls complement hosting-level limits. They do not replace an
edge WAF, a shared distributed rate limiter or resource isolation.
"""

from __future__ import annotations

import os
import threading
import time
from collections import deque

from fastapi.responses import JSONResponse
from starlette.datastructures import MutableHeaders

ALLOWED_ORIGINS = frozenset({
    "https://fredyfuness.github.io",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
})
UPLOAD_ENDPOINTS = frozenset({"/api/analyze", "/api/export"})
RATE_WINDOW_SECONDS = 60
MAX_UPLOAD_REQUESTS_PER_WINDOW = 60
MAX_ACTIVE_UPLOADS = 4
MAX_TRACKED_CLIENTS = 4096


class SlidingWindowLimiter:
    """Bounded per-instance limiter; keys are never persisted or logged."""

    def __init__(
        self,
        limit: int = MAX_UPLOAD_REQUESTS_PER_WINDOW,
        window_seconds: int = RATE_WINDOW_SECONDS,
        max_clients: int = MAX_TRACKED_CLIENTS,
    ):
        self.limit = limit
        self.window_seconds = window_seconds
        self.max_clients = max_clients
        self._requests: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def allow(self, client: str, now: float | None = None) -> bool:
        now = time.monotonic() if now is None else now
        with self._lock:
            if client not in self._requests and len(self._requests) >= self.max_clients:
                # Remove expired clients; if still full, fail closed rather than
                # allowing unbounded in-memory tracking.
                for key, queue in list(self._requests.items()):
                    if not queue or queue[-1] <= now - self.window_seconds:
                        del self._requests[key]
                if len(self._requests) >= self.max_clients:
                    return False

            queue = self._requests.setdefault(client, deque())
            while queue and queue[0] <= now - self.window_seconds:
                queue.popleft()
            if len(queue) >= self.limit:
                return False
            queue.append(now)
            return True


class ApiRequestGuardMiddleware:
    """Reject disallowed browser origins and throttle expensive POST uploads.

    Origin validation limits browser requests; it is not authentication.
    Clients without an Origin header (curl, scripts) remain permitted, but
    are rate-limited based on the connection peer's IP address.
    """

    def __init__(self, app, max_active: int = MAX_ACTIVE_UPLOADS):
        self.app = app
        self.max_active = max_active
        self.limiter = SlidingWindowLimiter()
        self._active = 0
        self._lock = threading.Lock()

    async def __call__(self, scope, receive, send):
        if (
            scope["type"] != "http"
            or scope.get("path") not in UPLOAD_ENDPOINTS
            or scope.get("method") != "POST"
        ):
            return await self.app(scope, receive, send)

        headers = dict(scope.get("headers", ()))
        origin = headers.get(b"origin", b"").decode("latin-1")
        if origin and origin not in ALLOWED_ORIGINS:
            return await JSONResponse(
                status_code=403,
                content={"detail": "Origen de solicitud no permitido"},
            )(scope, receive, send)

        peer = scope.get("client") or ("unknown", 0)
        client_ip = str(peer[0])  # Do not trust user-controlled X-Forwarded-For
        if not self.limiter.allow(client_ip):
            return await JSONResponse(
                status_code=429,
                content={"detail": "Demasiadas solicitudes. Intentá de nuevo en un minuto."},
                headers={"Retry-After": str(RATE_WINDOW_SECONDS)},
            )(scope, receive, send)

        with self._lock:
            if self._active >= self.max_active:
                return await JSONResponse(
                    status_code=503,
                    content={"detail": "El servidor está ocupado. Intentá de nuevo."},
                    headers={"Retry-After": "3"},
                )(scope, receive, send)
            self._active += 1

        try:
            await self.app(scope, receive, send)
        finally:
            with self._lock:
                self._active -= 1


class SecurityHeadersMiddleware:
    """Return restrictive headers for every API response, including errors."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        async def secure_send(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["X-Content-Type-Options"] = "nosniff"
                headers["X-Frame-Options"] = "DENY"
                headers["Referrer-Policy"] = "no-referrer"
                headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
                headers["Content-Security-Policy"] = (
                    "default-src 'none'; base-uri 'none'; "
                    "frame-ancestors 'none'; form-action 'none'"
                )
                headers["Cache-Control"] = "no-store, max-age=0"
                headers["Pragma"] = "no-cache"
                if scope.get("scheme") == "https" or os.getenv("APP_ENV") == "production":
                    # Never includeSubDomains on shared provider domains.
                    headers["Strict-Transport-Security"] = "max-age=31536000"
            await send(message)

        await self.app(scope, receive, secure_send)
