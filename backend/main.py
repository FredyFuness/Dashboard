"""Validated spreadsheet / CSV API with request-boundary upload protection."""

import io
import logging
from zipfile import BadZipFile, ZipFile

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from starlette.concurrency import run_in_threadpool

from analyzer import build_dashboard
from exporter import export_pdf, export_xlsx
from security import ALLOWED_ORIGINS, ApiRequestGuardMiddleware, SecurityHeadersMiddleware

logger = logging.getLogger(__name__)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MiB per file
MAX_REQUEST_BYTES = MAX_UPLOAD_BYTES + 64 * 1024  # Allow multipart framing
MAX_UNCOMPRESSED_BYTES = 80 * 1024 * 1024
MAX_ZIP_MEMBERS = 1000
ALLOWED_EXTENSIONS = (".xlsx", ".xlsm", ".csv")


class PayloadTooLarge(Exception):
    pass


class UploadSizeMiddleware:
    """Limit the entire HTTP body before multipart parsing (incl. chunked uploads)."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["path"] not in ("/api/analyze", "/api/export"):
            return await self.app(scope, receive, send)

        headers = dict(scope.get("headers", []))
        content_length = headers.get(b"content-length", b"").decode("ascii", "ignore")
        if content_length:
            try:
                if int(content_length) > MAX_REQUEST_BYTES:
                    return await JSONResponse(
                        status_code=413, content={"detail": "La solicitud supera los 10 MiB"}
                    )(scope, receive, send)
            except ValueError:
                return await JSONResponse(
                    status_code=400, content={"detail": "Content-Length no válido"}
                )(scope, receive, send)

        received = 0
        response_started = False

        async def limited_receive():
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > MAX_REQUEST_BYTES:
                    raise PayloadTooLarge()
            return message

        async def tracked_send(message):
            nonlocal response_started
            if message["type"] == "http.response.start":
                response_started = True
            await send(message)

        try:
            await self.app(scope, limited_receive, tracked_send)
        except PayloadTooLarge:
            if response_started:
                raise
            await JSONResponse(
                status_code=413, content={"detail": "La solicitud supera los 10 MiB"}
            )(scope, receive, send)


app = FastAPI(
    title="Dashboard de Datos API",
    # The service is public; anonymous clients do not need interactive docs.
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)
app.add_middleware(UploadSizeMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(ALLOWED_ORIGINS),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Accept"],
)
# Last middleware is outermost. Responses from the guard and size limiter
# also receive the security headers.
app.add_middleware(ApiRequestGuardMiddleware)
app.add_middleware(SecurityHeadersMiddleware)


def validate_excel_archive(file_bytes: bytes) -> None:
    try:
        with ZipFile(io.BytesIO(file_bytes)) as archive:
            members = archive.infolist()
            names = {item.filename for item in members}
            if not {"[Content_Types].xml", "xl/workbook.xml"}.issubset(names):
                raise HTTPException(
                    status_code=400, detail="El archivo no tiene la estructura de un Excel válido"
                )
            if (len(members) > MAX_ZIP_MEMBERS
                    or sum(item.file_size for item in members) > MAX_UNCOMPRESSED_BYTES):
                raise HTTPException(
                    status_code=413, detail="El Excel comprimido supera el límite permitido"
                )
    except (BadZipFile, OSError) as exc:
        raise HTTPException(
            status_code=400, detail="El archivo no tiene un formato Excel válido"
        ) from exc


async def _read_valid_upload(file: UploadFile) -> tuple[bytes, str]:
    filename = file.filename or ""
    try:
        if not filename.lower().endswith(ALLOWED_EXTENSIONS):
            raise HTTPException(
                status_code=400, detail="Solo se admiten archivos .xlsx, .xlsm y .csv"
            )
        data = await file.read(MAX_UPLOAD_BYTES + 1)
    finally:
        await file.close()

    if not data:
        raise HTTPException(status_code=400, detail="El archivo está vacío")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="El archivo supera los 10 MiB")
    if not filename.lower().endswith(".csv"):
        validate_excel_archive(data)
    return data, filename


def _analyze(data: bytes, filename: str, sheet: str | None) -> dict:
    try:
        return build_dashboard(data, sheet, filename)
    except (ValueError, BadZipFile, KeyError) as exc:
        raise HTTPException(
            status_code=400, detail=f"No se pudo leer el archivo: {exc}"
        ) from exc
    except Exception as exc:
        logger.exception("Error inesperado en análisis")
        raise HTTPException(
            status_code=422, detail="No se pudo procesar el archivo"
        ) from exc


@app.post("/api/analyze")
async def analyze(file: UploadFile = File(...), sheet_name: str | None = Form(None)):
    data, filename = await _read_valid_upload(file)
    return await run_in_threadpool(_analyze, data, filename, sheet_name)


@app.post("/api/export")
async def export_report(
    file: UploadFile = File(...),
    sheet_name: str | None = Form(None),
    report_format: str = Form("xlsx"),
):
    if report_format not in ("xlsx", "pdf"):
        raise HTTPException(status_code=400, detail="Formato de reporte no válido")
    data, filename = await _read_valid_upload(file)
    dashboard = await run_in_threadpool(_analyze, data, filename, sheet_name)
    try:
        if report_format == "xlsx":
            result = await run_in_threadpool(export_xlsx, dashboard)
            media = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        else:
            result = await run_in_threadpool(export_pdf, dashboard)
            media = "application/pdf"
    except Exception as exc:
        logger.exception("Error inesperado al exportar")
        raise HTTPException(
            status_code=422, detail="No se pudo generar el reporte"
        ) from exc
    return Response(
        content=result,
        media_type=media,
        headers={"Content-Disposition": f'attachment; filename="dashboard-reporte.{report_format}"'},
    )


@app.get("/api/health")
async def health():
    return {"status": "ok"}
