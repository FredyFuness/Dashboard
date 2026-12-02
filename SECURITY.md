# Seguridad y divulgación responsable

## Alcance

Este proyecto ofrece un frontend estático público (GitHub Pages) y una API pública de análisis de Excel/CSV (Render). No ofrece cuentas, sesiones, pagos ni persistencia de documentos.

### Medidas implementadas

- HTTPS para la web y el servicio público. La API devuelve HSTS en producción.
- CSP vía etiqueta meta y política `Referrer-Policy` en GitHub Pages; cabeceras HTTP reales en la API: CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store` y HSTS.
- CORS solo para los orígenes del frontend y desarrollo. Las cargas `POST` con un `Origin` no autorizado reciben HTTP 403. **CORS y Origin no son autenticación**; los clientes sin `Origin` también pueden usar la API.
- Cargas máximas de 10 MiB, detección de archivos Excel inválidos, límites del ZIP (entradas y tamaño descomprimido) y control de tamaño de cuerpo antes de que FastAPI analice multipart.
- Hasta 60 operaciones de carga por minuto y 4 operaciones activas por instancia. Rechaza excesos con 429/503. Son límites en memoria por proceso, no un firewall distribuido.
- Cálculo de indicadores y reportes en un hilo de trabajo, para no bloquear el bucle de eventos de FastAPI.
- Exportación Excel con neutralización de posibles fórmulas inyectadas. Sin logs de acceso de Uvicorn en Render.
- Comprobaciones con pytest/Playwright y escaneos periódicos `pip-audit` / `npm audit`. Dependabot propone actualizaciones de librerías.

### Cookies y privacidad

El código frontend no utiliza `document.cookie`, `localStorage`, cookies de sesión ni un servicio de analítica. No existe una finalidad que requiera un banner de consentimiento para cookies no esenciales. Existe una [política pública de privacidad y cookies](frontend/public/privacidad.html) y una explicación al lado del área de subida. Si se añade analítica/marketing en el futuro, se debe revisar la finalidad y la base de legitimación e implementar gestión de consentimiento antes de cargar esos servicios.

### Limitaciones conocidas / trabajos operativos

1. GitHub Pages no permite configurar cabeceras HTTP arbitrarias. La CSP de `<meta>` no puede imponer `frame-ancestors` ni HSTS. Para ello se requiere otro alojamiento con soporte de headers, o un proxy/CDN controlado.
2. La limitación de peticiones en memoria se reinicia con el proceso y no se comparte entre instancias. Para una aplicación con tráfico real implementar protección de abuso con límites en el proxy/edge y un rate limiter compartido.
3. Los archivos se analizan en el servidor: no hay cifrado de extremo a extremo y **no se deben subir datos sensibles, financieros identificables, credenciales o secretos** sin autorización y controles organizativos adicionales.
4. Las dependencias y aplicaciones alojadas por terceros tienen ciclos de actualización independientes. Los proveedores pueden registrar metadatos técnicos según sus políticas.
5. Antes de uso comercial o procesamiento de datos personales regulados, publicar un contacto privado del responsable, completar evaluación jurídica de las obligaciones locales y formalizar las condiciones de procesamiento con los proveedores.
6. El servicio de Render debe desplegar la versión nueva; publicar GitHub Pages por sí solo no actualiza automáticamente un backend que no esté sincronizado con el repositorio.

### Reportar una vulnerabilidad

No incluyas contraseñas, secretos o datos personales en incidencias públicas. Solicita un canal de comunicación privado desde el [perfil del mantenedor](https://github.com/FredyFuness). Para problemas no sensibles, usá las [incidencias del repositorio](https://github.com/FredyFuness/Dashboard/issues).

Se recomienda habilitar **Private Vulnerability Reporting** en GitHub Security una vez verificado que la cuenta y el repositorio lo admiten; el código no puede activarlo solo mediante un archivo.

### Pruebas

```bash
cd backend
python -m pip install -r requirements-test.txt
python -m pytest -q
```

```bash
cd frontend
npm ci
npm run lint
npm run build
```

El workflow `security-audit.yml` ejecuta auditorías de dependencias en los pull requests y semanalmente.
