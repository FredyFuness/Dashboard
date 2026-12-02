"""Regression tests for the public API's security boundaries."""

import io

import pandas as pd
from fastapi.testclient import TestClient

from main import MAX_UPLOAD_BYTES, app
from security import SlidingWindowLimiter

client = TestClient(app)


def valid_workbook():
    buffer = io.BytesIO()
    pd.DataFrame({"Categoría": ["A", "B"], "Ventas": [2, 5]}).to_excel(buffer, index=False)
    return buffer.getvalue()


def test_api_has_restrictive_headers_without_cookies():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert response.headers["Referrer-Policy"] == "no-referrer"
    assert response.headers["Cache-Control"].startswith("no-store")
    assert "frame-ancestors 'none'" in response.headers["Content-Security-Policy"]
    assert "camera=()" in response.headers["Permissions-Policy"]
    assert "set-cookie" not in response.headers


def test_hsts_on_https_responses():
    with TestClient(app, base_url="https://testserver") as secure_client:
        response = secure_client.get("/api/health")
    assert response.headers["Strict-Transport-Security"] == "max-age=31536000"


def test_security_headers_also_apply_to_http_errors():
    response = client.post(
        "/api/analyze",
        content=b"dummy",
        headers={
            "Content-Type": "application/octet-stream",
            "Content-Length": str(MAX_UPLOAD_BYTES * 2),
        },
    )
    assert response.status_code == 413
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["Cache-Control"].startswith("no-store")


def test_forbidden_origin_cannot_initiate_upload():
    response = client.post(
        "/api/analyze",
        files={"file": ("datos.xlsx", valid_workbook(), "application/octet-stream")},
        headers={"Origin": "https://example.invalid"},
    )
    assert response.status_code == 403
    assert response.json()["detail"] == "Origen de solicitud no permitido"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers.get("Access-Control-Allow-Origin") is None


def test_allowed_browser_origin_can_upload():
    response = client.post(
        "/api/analyze",
        files={"file": ("datos.xlsx", valid_workbook(), "application/octet-stream")},
        headers={"Origin": "https://fredyfuness.github.io"},
    )
    assert response.status_code == 200
    assert response.headers["Access-Control-Allow-Origin"] == "https://fredyfuness.github.io"


def test_cors_preflight_restricts_unknown_domains():
    accepted = client.options(
        "/api/analyze",
        headers={
            "Origin": "https://fredyfuness.github.io",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert accepted.status_code == 200
    assert accepted.headers["Access-Control-Allow-Origin"] == "https://fredyfuness.github.io"

    denied = client.options(
        "/api/analyze",
        headers={
            "Origin": "https://example.invalid",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert denied.status_code == 400
    assert denied.headers.get("Access-Control-Allow-Origin") is None


def test_https_exports_are_not_cacheable():
    with TestClient(app, base_url="https://testserver") as secure_client:
        response = secure_client.post(
            "/api/export",
            files={"file": ("datos.xlsx", valid_workbook(), "application/octet-stream")},
            data={"report_format": "pdf"},
        )
    assert response.status_code == 200
    assert response.content.startswith(b"%PDF")
    assert response.headers["Cache-Control"].startswith("no-store")
    assert "set-cookie" not in response.headers
    assert response.headers["X-Content-Type-Options"] == "nosniff"


def test_interactive_docs_are_not_publicly_available():
    assert client.get("/docs").status_code == 404
    assert client.get("/redoc").status_code == 404
    assert client.get("/openapi.json").status_code == 404


def test_limiter_rejects_bursts_and_resets_after_window():
    limiter = SlidingWindowLimiter(limit=2, window_seconds=60)
    assert limiter.allow("client-a", now=10)
    assert limiter.allow("client-a", now=11)
    assert not limiter.allow("client-a", now=12)
    assert limiter.allow("client-b", now=12)
    assert limiter.allow("client-a", now=71)


def test_limiter_caps_tracked_clients():
    limiter = SlidingWindowLimiter(limit=1, window_seconds=60, max_clients=1)
    assert limiter.allow("client-a", now=10)
    assert not limiter.allow("client-b", now=20)
    assert limiter.allow("client-b", now=71)
