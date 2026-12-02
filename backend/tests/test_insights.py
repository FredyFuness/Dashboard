import pandas as pd

from insights import build_insights


def _columns(*, numeric=None, datetime=None, categorical=None):
    return {
        "numeric": numeric or [],
        "datetime": datetime or [],
        "categorical": categorical or [],
    }


def test_trend_is_neutral_not_an_automatic_success_or_failure():
    frame = pd.DataFrame({
        "Fecha": pd.date_range("2026-01-01", periods=8),
        "Ventas": [10, 10, 10, 10, 25, 25, 25, 25],
    })
    findings = build_insights(frame, _columns(numeric=["Ventas"], datetime=["Fecha"]))
    trend = next(item for item in findings if "Variación" in item["title"])
    assert trend["severity"] == "info"
    assert "aumentó" in trend["description"]
    assert "no indica necesariamente" in trend["suggestion"]


def test_negative_baseline_skips_misleading_percentage_growth():
    frame = pd.DataFrame({
        "Fecha": pd.date_range("2026-01-01", periods=8),
        "Balance": [-10, -12, -8, -9, 4, 5, 6, 7],
    })
    findings = build_insights(frame, _columns(numeric=["Balance"], datetime=["Fecha"]))
    assert not any("Variación" in item["title"] for item in findings)


def test_negative_category_totals_do_not_produce_shares():
    frame = pd.DataFrame({"Grupo": ["A", "B"], "Saldo": [100, -50]})
    findings = build_insights(frame, _columns(numeric=["Saldo"], categorical=["Grupo"]))
    assert not any("Concentración" in item["title"] for item in findings)


def test_missing_data_warnings_have_priority():
    frame = pd.DataFrame({f"Campo {i}": [None, i] for i in range(12)})
    findings = build_insights(frame, _columns())
    assert len(findings) == 8
    assert all(item["severity"] == "warning" for item in findings)


def test_outlier_warning_is_descriptive_not_definitive():
    frame = pd.DataFrame({"Monto": [10, 11, 12, 13, 14, 15, 16, 200]})
    findings = build_insights(frame, _columns(numeric=["Monto"]))
    item = next(entry for entry in findings if "atípicos" in entry["title"])
    assert item["severity"] == "info"
    assert "IQR" in item["description"]
    assert "no demuestra" in item["suggestion"]


def test_unnamed_excel_columns_are_grouped_in_one_warning():
    frame = pd.DataFrame({
        "Unnamed: 2": [1, None, None, 4],
        "Unnamed: 3": [1, None, None, 4],
        "Unnamed: 4": [1, None, None, 4],
        "Importe": [100, 200, None, 400],
    })
    results = build_insights(frame, _columns(numeric=["Importe"]))
    grouped = [item for item in results if "sin encabezado" in item["title"]]
    assert len(grouped) == 1
    assert "3 columnas" in grouped[0]["description"]
    assert any("Importe" in item["title"] for item in results)
    assert len(results) == 2
