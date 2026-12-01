"""Build bounded PDF and Excel summary reports without persisting user data."""

import io
import textwrap
from datetime import date, datetime

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas


def _safe_cell(value):
    if value is None:
        return ""
    if isinstance(value, (datetime, date, int, float, bool)):
        return value
    text = str(value)
    # Avoid formula injection when exporting content from untrusted uploads.
    return "'" + text if text.lstrip().startswith(("=", "+", "-", "@")) else text


def export_xlsx(dashboard: dict) -> bytes:
    book = Workbook()
    summary = book.active
    summary.title = "Indicadores"
    summary.append(["Indicador", "Suma", "Promedio", "Mínimo", "Máximo", "Registros"])
    for kpi in dashboard["kpis"]:
        summary.append([
            _safe_cell(kpi["label"]), kpi["sum"], kpi["avg"],
            kpi["min"], kpi["max"], kpi["count"],
        ])
    summary.freeze_panes = "A2"
    for cell in summary[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="253858")

    insights = book.create_sheet("Observaciones")
    insights.append(["Nivel", "Hallazgo", "Descripción", "Sugerencia"])
    for entry in dashboard["insights"]:
        insights.append([
            _safe_cell(entry.get("severity", "")),
            _safe_cell(entry.get("title", "")),
            _safe_cell(entry.get("description", "")),
            _safe_cell(entry.get("suggestion", "")),
        ])
    insights.freeze_panes = "A2"

    preview = book.create_sheet("Vista previa")
    preview.append([_safe_cell(column) for column in dashboard["preview"]["columns"]])
    for record in dashboard["preview"]["rows"]:
        preview.append([
            _safe_cell(record.get(column))
            for column in dashboard["preview"]["columns"]
        ])
    preview.freeze_panes = "A2"

    for ws in book.worksheets:
        for column in ws.columns:
            label = column[0].column_letter
            width = min(55, max(12, max(len(str(c.value or "")) for c in column) + 2))
            ws.column_dimensions[label].width = width

    output = io.BytesIO()
    book.save(output)
    return output.getvalue()


def export_pdf(dashboard: dict) -> bytes:
    output = io.BytesIO()
    pdf = canvas.Canvas(output, pagesize=A4)
    page_w, page_h = A4
    x = 42
    y = page_h - 52

    def write_line(content, *, bold=False):
        nonlocal y
        for line in textwrap.wrap(str(content), width=94, break_long_words=True) or [""]:
            if y < 58:
                pdf.showPage()
                y = page_h - 52
            pdf.setFont("Helvetica-Bold" if bold else "Helvetica", 10 if bold else 9)
            pdf.drawString(x, y, line.encode("latin-1", "replace").decode("latin-1"))
            y -= 15

    write_line("Reporte de análisis de datos", bold=True)
    write_line(f"Hoja: {dashboard['selectedSheet']} | Registros: {dashboard['rowCount']}")
    y -= 12
    write_line("INDICADORES", bold=True)
    if not dashboard["kpis"]:
        write_line("No se detectaron indicadores numéricos.")
    for item in dashboard["kpis"]:
        write_line(
            f"{item['label']}: suma {item['sum']}; promedio {item['avg']}; "
            f"mínimo {item['min']}; máximo {item['max']}; n={item['count']}"
        )
    y -= 12
    write_line("OBSERVACIONES ESTADÍSTICAS", bold=True)
    if not dashboard["insights"]:
        write_line("No se generaron observaciones automáticas.")
    for item in dashboard["insights"]:
        write_line(item["title"], bold=True)
        write_line(item["description"])
        write_line("Sugerencia: " + item["suggestion"])
        y -= 5
    y -= 12
    write_line("GRÁFICOS PROPUESTOS", bold=True)
    for chart in dashboard["charts"]:
        write_line(chart["title"])
    y -= 12
    write_line("Nota: observaciones basadas en reglas, no decisiones automáticas.")
    write_line("El Excel exportado contiene una vista previa de hasta 50 filas.")

    pdf.save()
    return output.getvalue()
