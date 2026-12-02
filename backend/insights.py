"""Conservative, explanatory statistical observations; not business decisions."""

from typing import Any

import pandas as pd

MAX_INSIGHTS = 8


def _missing_data_insights(df: pd.DataFrame) -> list[dict[str, Any]]:
    insights = []
    unnamed = []
    for col in df.columns:
        null_pct = df[col].isna().mean()
        if null_pct < 0.15:
            continue
        if str(col).lower().startswith("unnamed:"):
            unnamed.append((col, null_pct))
            continue
        insights.append({
            "severity": "warning",
            "title": f'Datos incompletos en "{col}"',
            "description": f'El {null_pct * 100:.0f}% de "{col}" no tiene datos.',
            "suggestion": "Comprobá si los valores faltantes son esperados antes de interpretar los indicadores.",
        })
    if unnamed:
        insights.append({
            "severity": "warning",
            "title": "Columnas sin encabezado con datos faltantes",
            "description": (
                f"Se detectaron {len(unnamed)} columnas sin nombre con al menos "
                "un 15% de valores faltantes."
            ),
            "suggestion": (
                "Revisá los encabezados, celdas combinadas o filas de título de tu hoja. "
                "Estas columnas se conservan en los datos originales."
            ),
        })
    return insights


def _trend_insights(
    df: pd.DataFrame, datetime_cols: list[str], numeric_cols: list[str]
) -> list[dict[str, Any]]:
    if not datetime_cols or not numeric_cols:
        return []

    date_col = datetime_cols[0]
    data = df.dropna(subset=[date_col]).copy()
    if len(data) < 6:
        return []

    # Split by distinct days, not by record counts: an unusually busy day
    # should not shift the timeline boundary.
    data["_day"] = data[date_col].dt.normalize()
    unique_days = sorted(data["_day"].unique())
    if len(unique_days) < 6:
        return []

    boundary = unique_days[len(unique_days) // 2]
    earlier = data.loc[data["_day"] < boundary]
    later = data.loc[data["_day"] >= boundary]
    if len(earlier) < 3 or len(later) < 3:
        return []

    findings = []
    for col in numeric_cols[:4]:
        first = earlier[col].dropna()
        second = later[col].dropna()
        if len(first) < 3 or len(second) < 3:
            continue
        a = float(first.mean())
        b = float(second.mean())
        # Percentage changes from zero/negative baselines are misleading.
        if a <= 0:
            continue
        change = (b - a) / a * 100
        if abs(change) < 20:
            continue
        direction = "aumentó" if change > 0 else "disminuyó"
        findings.append({
            "severity": "info",
            "title": f'Variación del promedio de "{col}"',
            "description": (
                f'El promedio por registro de "{col}" {direction} '
                f'un {abs(change):.0f}% entre las dos mitades cronológicas '
                f'de las fechas disponibles ({len(first)} y {len(second)} registros válidos).'
            ),
            "suggestion": (
                "Verificá diferencias en la cantidad de registros y la estacionalidad. "
                "Una variación no indica necesariamente un resultado bueno o malo."
            ),
        })
    return findings


def _category_insights(
    df: pd.DataFrame, categorical_cols: list[str], numeric_cols: list[str]
) -> list[dict[str, Any]]:
    if not categorical_cols or not numeric_cols:
        return []
    metric = numeric_cols[0]
    findings = []
    for cat_col in categorical_cols[:2]:
        grouped = (
            df.groupby(cat_col, dropna=True)[metric]
            .sum(min_count=1)
            .dropna()
            .sort_values(ascending=False)
        )
        if len(grouped) < 2:
            continue

        # Shares require a strictly positive total with no negative groups.
        total = float(grouped.sum())
        if total <= 0 or (grouped < 0).any():
            continue
        top_name, top_value = grouped.index[0], float(grouped.iloc[0])
        share = top_value / total * 100
        if share >= 50:
            findings.append({
                "severity": "info",
                "title": f'Concentración en "{top_name}"',
                "description": (
                    f'"{top_name}" concentra el {share:.0f}% de la suma '
                    f'de "{metric}" agrupada por "{cat_col}".'
                ),
                "suggestion": (
                    "Comprobá si la concentración es normal para tus datos. "
                    "No implica por sí sola un riesgo ni un desempeño positivo."
                ),
            })
    return findings


def _outlier_insights(df: pd.DataFrame, numeric_cols: list[str]) -> list[dict[str, Any]]:
    findings = []
    for col in numeric_cols[:4]:
        series = df[col].dropna()
        if len(series) < 8 or series.nunique() < 4:
            continue
        q1, q3 = series.quantile([0.25, 0.75])
        iqr = q3 - q1
        if iqr <= 0:
            continue
        upper, lower = q3 + 1.5 * iqr, q1 - 1.5 * iqr
        count = int(((series > upper) | (series < lower)).sum())
        if count:
            findings.append({
                "severity": "info",
                "title": f'Posibles valores atípicos en "{col}"',
                "description": (
                    f'Se detectaron {count} registros fuera del intervalo '
                    f'calculado con la regla de 1,5 × IQR para "{col}".'
                ),
                "suggestion": (
                    "Revisá si representan casos válidos o errores de registro; "
                    "el criterio IQR no demuestra que sean datos incorrectos."
                ),
            })
    return findings


def build_insights(
    df: pd.DataFrame, columns: dict[str, list[str]]
) -> list[dict[str, Any]]:
    # Missing-data warnings take priority when there are many observations.
    findings = [
        *_missing_data_insights(df),
        *_trend_insights(df, columns["datetime"], columns["numeric"]),
        *_category_insights(df, columns["categorical"], columns["numeric"]),
        *_outlier_insights(df, columns["numeric"]),
    ]
    return findings[:MAX_INSIGHTS]
