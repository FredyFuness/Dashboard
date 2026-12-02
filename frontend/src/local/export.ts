import type { DashboardData } from '../types'
import { makeZip } from './zip'

const esc = (text: unknown): string => String(text ?? '')
  .slice(0, 32767)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')
  .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')

function colName(index: number): string {
  let result = ''
  let n = index + 1
  while (n) { n--; result = String.fromCharCode(65 + n % 26) + result; n = Math.floor(n / 26) }
  return result
}

function worksheet(rows: unknown[][]): string {
  const contents = rows.map((row, r) => {
    const cells = row.map((value, c) => {
      if (value === null || value === undefined) return ''
      const ref = colName(c) + (r + 1)
      if (typeof value === 'number' && Number.isFinite(value)) {
        return '<c r="' + ref + '"><v>' + value + '</v></c>'
      }
      // A literal inline string is not evaluated as a formula by spreadsheet apps.
      return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' +
        esc(value) + '</t></is></c>'
    }).join('')
    return '<row r="' + (r + 1) + '">' + cells + '</row>'
  }).join('')
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetData>' + contents + '</sheetData></worksheet>'
}

export function localExcelReport(data: DashboardData): Blob {
  const sheets: Array<{ name: string; rows: unknown[][] }> = [
    {
      name: 'Indicadores',
      rows: [
        ['Indicador', 'Suma', 'Promedio', 'Mínimo', 'Máximo', 'Registros'],
        ...data.kpis.map(k => [k.label, k.sum, k.avg, k.min, k.max, k.count]),
      ],
    },
    {
      name: 'Observaciones',
      rows: [
        ['Nivel', 'Hallazgo', 'Descripción', 'Sugerencia'],
        ...data.insights.map(item => [item.severity, item.title, item.description, item.suggestion]),
      ],
    },
    {
      name: 'Vista previa',
      rows: [
        data.preview.columns,
        ...data.preview.rows.map(row => data.preview.columns.map(col => row[col] ?? null)),
      ],
    },
  ]
  const names = sheets.map((sheet, index) =>
    '<sheet name="' + esc(sheet.name) + '" sheetId="' + (index + 1) + '" r:id="rId' + (index + 1) + '"/>').join('')
  const files = [
    {
      name: '[Content_Types].xml',
      content: '<?xml version="1.0" encoding="UTF-8"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i+1) +
          '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') +
        '</Types>',
    },
    {
      name: '_rels/.rels',
      content: '<?xml version="1.0" encoding="UTF-8"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>',
    },
    {
      name: 'xl/workbook.xml',
      content: '<?xml version="1.0" encoding="UTF-8"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<sheets>' + names + '</sheets></workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content: '<?xml version="1.0" encoding="UTF-8"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets.map((_, i) => '<Relationship Id="rId' + (i+1) +
          '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
          'Target="worksheets/sheet' + (i+1) + '.xml"/>').join('') +
        '</Relationships>',
    },
    ...sheets.map((sheet, i) => ({
      name: 'xl/worksheets/sheet' + (i + 1) + '.xml',
      content: worksheet(sheet.rows),
    })),
  ]
  const bytes = makeZip(files)
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

/** Latin-1 safe WinAnsi PDF without relying on a remote conversion service. */
function pdfEscape(value: string): string {
  return Array.from(value)
    .map(char => {
      const n = char.charCodeAt(0)
      return n > 255 ? '?' : char
    })
    .join('')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function wrap(text: string, limit = 90): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ')
  const result: string[] = []
  let line = ''
  for (const word of words) {
    if (line && (line.length + word.length + 1) > limit) {
      result.push(line)
      line = ''
    }
    if (word.length > limit) {
      if (line) { result.push(line); line = '' }
      for (let i = 0; i < word.length; i += limit) result.push(word.slice(i, i + limit))
    } else {
      line += (line ? ' ' : '') + word
    }
  }
  if (line) result.push(line)
  return result.length ? result : ['']
}

const latin1 = (text: string): Uint8Array =>
  Uint8Array.from(Array.from(text, ch => ch.charCodeAt(0) <= 255 ? ch.charCodeAt(0) : 63))

export function localPdfReport(data: DashboardData): Blob {
  const paragraphs: string[] = [
    'DASHBOARD - REPORTE DE ANALISIS',
    'Hoja: ' + data.selectedSheet + ' | Registros: ' + data.rowCount,
    '',
    'INDICADORES',
    ...data.kpis.map(item => item.label + ': suma ' + item.sum +
      ', promedio ' + item.avg + ', mínimo ' + item.min + ', máximo ' + item.max +
      ', registros ' + item.count),
    '',
    'OBSERVACIONES',
    ...data.insights.flatMap(item => [item.title, item.description, 'Sugerencia: ' + item.suggestion, '']),
    '',
    'GRAFICOS PROPUESTOS',
    ...data.charts.map(chart => chart.title),
    '',
    'Las observaciones son orientativas y deben verificarse.',
    'Reporte procesado localmente en tu navegador, sin cargar archivos al servidor.',
    'El Excel contiene una vista previa de hasta 50 filas.',
  ]
  const lines = paragraphs.flatMap(paragraph => wrap(paragraph, 86))
  const pages: string[][] = []
  for (let i = 0; i < lines.length; i += 52) pages.push(lines.slice(i, i + 52))
  if (!pages.length) pages.push(['Reporte vacío'])

  const objects: string[] = []
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  const kids = pages.map((_, i) => (4 + i * 2) + ' 0 R').join(' ')
  objects[2] = '<< /Type /Pages /Kids [' + kids + '] /Count ' + pages.length + ' >>'
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'

  pages.forEach((page, index) => {
    const pageId = 4 + index * 2
    const streamId = pageId + 1
    const content = page.map((line, lineIndex) => 'BT /F1 10 Tf 42 ' +
      (796 - lineIndex * 14) + ' Td (' + pdfEscape(line) + ') Tj ET').join('\n') + '\n'
    objects[pageId] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ' +
      '/Resources << /Font << /F1 3 0 R >> >> /Contents ' + streamId + ' 0 R >>'
    objects[streamId] = '<< /Length ' + latin1(content).length + ' >>\nstream\n' +
      content + 'endstream'
  })

  let text = '%PDF-1.4\n'
  const offsets = [0]
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = latin1(text).length
    text += i + ' 0 obj\n' + objects[i] + '\nendobj\n'
  }
  const xref = latin1(text).length
  text += 'xref\n0 ' + objects.length + '\n0000000000 65535 f \n'
  for (let i = 1; i < objects.length; i++) {
    text += String(offsets[i]).padStart(10, '0') + ' 00000 n \n'
  }
  text += 'trailer\n<< /Size ' + objects.length + ' /Root 1 0 R >>\n' +
    'startxref\n' + xref + '\n%%EOF'
  return new Blob([latin1(text).buffer as ArrayBuffer], { type: 'application/pdf' })
}
