# Dashboard automático desde Excel y CSV

Aplicación web para convertir archivos de datos en indicadores, gráficos y observaciones estadísticas. Basada en **React + TypeScript + Vite + Recharts** y una API **Python + FastAPI + pandas**.

## Funciones

- Importar **Excel (.xlsx/.xlsm)** y **CSV (.csv)** de hasta **10 MiB**.
- Seleccionar hojas para Excel (un CSV se trata como una sola tabla).
- Detección heurística de columnas numéricas, fechas y categorías.
- KPIs de suma, promedio, mínimo, máximo y recuento.
- Gráficos de líneas, barras y pastel, hasta seis por dashboard.
- Observaciones estadísticas: datos faltantes, cambios de promedio por registro, concentración de categorías y posibles valores atípicos (IQR).
- Vista previa de hasta **50 filas**.
- Descargar reportes **PDF y Excel (.xlsx)** con indicadores y observaciones.
- Imprimir el dashboard desde el navegador, incluidos sus gráficos (podés elegir “Guardar como PDF”).
- Estilos básicos para móviles e impresión.

**Importante:** las observaciones no provienen de un modelo de IA generativa y **no** constituyen predicciones ni recomendaciones financieras automáticas. No todos los campos numéricos tienen una suma interpretable: validá los tipos de datos y el sentido de los indicadores antes de tomar decisiones.

## Experiencia visual renovada

La interfaz incorpora una portada **hero full-bleed**, un área de importación **split-screen**, una cuadrícula **bento** para capacidades e indicadores, una disposición **masonry** para gráficos y aplicaciones y una navegación **sticky** que cambia según se haya cargado un archivo.

La sección «Cómo funciona» incluye **6 fotogramas SVG** originales en `frontend/public/sequence/`, actualizados conforme el usuario desplaza la página. Las tarjetas usan **scroll reveal** mediante IntersectionObserver. Ambas experiencias respetan `prefers-reduced-motion`; no requieren bibliotecas adicionales. El diseño admite pantallas móviles, navegación por teclado y estilos de impresión.

Después de elegir un archivo, se puede utilizar el análisis local o la API, la selección de hojas, los KPI, las observaciones estadísticas y las descargas PDF/Excel. Las advertencias duplicadas de columnas sin encabezado (`Unnamed:`) se consolidan en un único aviso, sin modificar los datos originales.

## Modo privado: análisis local o en servidor

La opción predeterminada es **En mi navegador**. Excel (.xlsx/.xlsm) y CSV se leen, analizan y exportan localmente desde el frontend; los datos del documento no se envían a Render ni a otra API. El usuario puede cambiar expresamente a **En el servidor**, que utiliza FastAPI/Python con carga HTTPS. Si una importación local falla, **nunca** se cambia automáticamente al modo remoto.

El modo local:
- No necesita credenciales, registro, cookies ni almacenar archivos en una base de datos.
- Lee libros OOXML mediante APIs nativas del navegador (ZIP y XML), sin descargar paquetes externos adicionales; no ejecuta macros, fórmulas ni código del archivo.
- Calcula KPIs, gráficos, alertas de datos faltantes y observaciones IQR; permite seleccionar hojas.
- Genera PDF y Excel (.xlsx) en el mismo dispositivo. Ambos contienen resúmenes y observaciones; la vista previa del Excel se limita a 50 filas.
- Acepta hasta 10 MiB por archivo y limita el tamaño descomprimido de entradas ZIP (80 MiB totales).
- Puede diferir del análisis Python para libros complejos, formatos y estilos de fechas poco habituales, CSVs ambiguos o cálculos de fecha/agrupaciones. Los libros con fórmulas se analizan usando únicamente sus valores almacenados.
- Limita el modo local a **25 000 filas** por hoja (además del límite de 10 MiB y 200 columnas). Para datos más grandes, se puede elegir expresamente el modo servidor.
- No sube los archivos al servidor; el sitio web sigue descargando el código desde GitHub Pages.

Los usuarios tienen acceso a los [Términos de uso](frontend/public/terminos.html) y a la [Política de privacidad y cookies](frontend/public/privacidad.html). Los términos son un borrador informativo para una herramienta gratuita y necesitan revisión legal y un canal privado de contacto antes de uso comercial regulado.

## Privacidad y cookies

El frontend no instala cookies propias ni incorpora servicios de analítica o publicidad. Por tanto, **no se muestra un banner de consentimiento para cookies inexistentes**. Se ofrece una página de [Privacidad y cookies](frontend/public/privacidad.html) accesible desde el pie de página y una explicación del envío de archivos junto al selector.

En modo local, los documentos permanecen en la memoria del navegador. Solo se envían temporalmente a Render cuando se selecciona expresamente el modo servidor; no se almacenan permanentemente en una base de datos de la aplicación. Los proveedores de infraestructura pueden mantener registros técnicos propios. No subas información sensible o confidencial sin autorización. El diseño usa fuentes del sistema, sin descargas externas de Google Fonts.

Para la política de seguridad, controles operativos, límites y divulgación responsable, consultá [SECURITY.md](SECURITY.md).

## Seguridad y límites

- La API admite únicamente .xlsx, .xlsm y .csv.
- Un guardia de API limita las cargas por instancia a 60 solicitudes/minuto por dirección de conexión y hasta 4 solicitudes activas (no sustituye un WAF). CORS y los orígenes admitidos están restringidos a GitHub Pages y desarrollo.
- El backend devuelve cabeceras de seguridad y evita cachear los archivos/resultados. GitHub Pages incorpora una CSP parcial mediante metaetiqueta, ya que no admite headers configurables.
- Un middleware ASGI rechaza cuerpos de petición que superan **10 MiB + 64 KiB de encabezados multipart**, incluso sin `Content-Length`. También se limita la lectura del archivo individual a 10 MiB.
- Para Excel, además se valida la estructura OOXML y se rechazan archivos ZIP con más de 1000 entradas o más de 80 MiB declarados al descomprimir.
- Los encabezados duplicados, hojas vacías y selección de hojas inexistentes generan errores de validación.
- Se neutralizan textos que parezcan fórmulas en los reportes Excel exportados.
- No se persisten archivos ni reportes en el servidor.
- La exportación de Excel contiene **indicadores, observaciones y la vista previa de 50 filas**; no incluye todos los registros de archivos grandes.
- Para producción, implementar también límites y protección ante cargas concurrentes en el proxy/ingress, observabilidad y restricciones de recursos. El límite de expansión ZIP es defensivo, no constituye una garantía completa ante archivos maliciosos.

## Ejecutar localmente

Recomendado Python 3.12 y Node.js 24.

Backend:

```bash
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```

Frontend (otra terminal):

```bash
cd frontend
npm ci
npm run dev
```

Abrí `http://localhost:5173/Dashboard/`. La URL de la API es `http://localhost:8000` salvo que configures `VITE_API_BASE`.

## Pruebas y verificación

Backend:

```bash
cd backend
python -m pip install -r requirements-test.txt
python -m pytest -q
```

Frontend:

```bash
cd frontend
npm ci
npm run lint
npm run build
```

Pruebas E2E reales con Chromium y la API encendida, desde `frontend/`:

```bash
npm install --no-save --package-lock=false @playwright/test@1.65.0
npx playwright install chromium
npx playwright test
```

Los workflows de `.github/workflows/backend-tests.yml` y `.github/workflows/frontend-checks.yml` realizan estas comprobaciones en cada pull request. Los E2E incluyen ambos modos: verifican que las cargas CSV/Excel y las exportaciones locales no envían datos a la API, y también prueban la vía FastAPI real.

## Deploy

- Frontend: **GitHub Pages** en `/Dashboard/`, vía `.github/workflows/deploy-pages.yml`.
- Backend: servicio **Render** definido por `render.yaml` (requiere que el servicio esté conectado a este repositorio y desplegado).
- La API expone `GET /api/health` para verificar disponibilidad.
- **No** se garantiza que Render esté online por el solo hecho de que el frontend compile. El entorno de producción debe comprobarse aparte.

## Limitaciones actuales

- CSV admite separadores habituales (coma, punto y coma, tabulador y barra vertical) y codificación UTF-8 o Windows-1252.
- El backend permite hasta 100 000 filas y 200 columnas; el lector local limita el tamaño y la expansión ZIP para proteger los recursos del navegador.
- No admite `.xls` antiguos ni datos procedentes directamente de Google Sheets.
- Los resúmenes de tendencias requieren suficientes fechas diferentes y usan comparaciones descriptivas, no inferencia causal.
- Los reportes PDF descargados son un resumen textual; para exportar los gráficos visualmente, utilizá el botón **Imprimir dashboard con gráficos** y elegí Guardar como PDF.
