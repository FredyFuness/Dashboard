import { ZipReader } from './zip'

export type Cell = string | number | boolean | null
export interface DataTable {
  headers: string[]
  rows: Cell[][]
  sheetNames: string[]
  selectedSheet: string
}
const LIMIT_BYTES = 10 * 1024 * 1024
const MAX_ROWS = 100_000
const MAX_COLUMNS = 200
const MAX_XML = 25 * 1024 * 1024
const XLSX_MIME = /\.(xlsx|xlsm)$/i

function xmlDocument(value: string): Document {
  if (value.length > MAX_XML || /<!\s*(?:DOCTYPE|ENTITY)/i.test(value)) {
    throw Error('El XML del archivo Excel supera los límites o contiene entidades no permitidas.')
  }
  const doc = new DOMParser().parseFromString(value, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw Error('El archivo Excel contiene XML incorrecto.')
  return doc
}

function tags(element: Document | Element, name: string): Element[] {
  return Array.from(element.getElementsByTagNameNS('*', name))
}

function direct(element: Element, name: string): Element | undefined {
  return Array.from(element.children).find(child => child.localName === name)
}

function xmlText(element: Element): string {
  return tags(element, 't').map(item => item.textContent ?? '').join('')
}

function normalPath(target: string): string {
  if (/^[a-z]+:/i.test(target) || target.includes('\\') || target.includes('?') || target.includes('#')) {
    throw Error('El archivo Excel contiene una relación de ruta no permitida.')
  }
  const parts = target.startsWith('/') ? [] : ['xl']
  for (const part of target.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (!parts.length) throw Error('Ruta Excel no permitida.')
      parts.pop()
    } else {
      parts.push(part)
    }
  }
  return parts.join('/')
}

function detectDateStyles(styles?: Document): Set<number> {
  const result = new Set<number>()
  if (!styles) return result
  const builtin = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58])
  const custom = new Set<number>()
  for (const fmt of tags(styles, 'numFmt')) {
    const id = Number(fmt.getAttribute('numFmtId'))
    const code = (fmt.getAttribute('formatCode') ?? '')
      .replace(/"[^"]*"/g, '')
      .replace(/\\./g, '')
      .replace(/\[[^\]]*]/g, '')
    if (/[dy]/i.test(code) && /[mdyhs]/i.test(code)) custom.add(id)
  }
  const xfs = tags(styles, 'cellXfs')[0]
  if (!xfs) return result
  Array.from(xfs.children).forEach((xf, index) => {
    const id = Number(xf.getAttribute('numFmtId'))
    if (builtin.has(id) || custom.has(id)) result.add(index)
  })
  return result
}

function excelDate(serial: number, use1904: boolean): string | null {
  if (!Number.isFinite(serial) || serial < 0 || serial > 2958465) return null
  const epoch = Date.UTC(use1904 ? 1904 : 1899, use1904 ? 0 : 11, use1904 ? 1 : 30)
  const date = new Date(epoch + Math.floor(serial) * 86_400_000)
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10)
}

function colIndex(ref: string): number {
  const match = /^([A-Z]{1,4})\d+$/i.exec(ref)
  if (!match) throw Error('Referencia de celda Excel incorrecta.')
  let value = 0
  for (const c of match[1].toUpperCase()) value = value * 26 + c.charCodeAt(0) - 64
  return value - 1
}

function normalizeTable(headers: Cell[], data: Cell[][], sheets: string[], selected: string): DataTable {
  let cols = headers.map((value, i) => {
    const text = String(value ?? '').trim()
    return text || 'Unnamed: ' + i
  })
  if (cols.length > MAX_COLUMNS) throw Error('Máximo 200 columnas en el modo local.')
  if (new Set(cols).size !== cols.length) throw Error('La hoja contiene encabezados duplicados.')

  let rows = data.filter(row => row.some(cell => cell !== null && String(cell).trim() !== ''))
  if (rows.length > MAX_ROWS) throw Error('Máximo 100 000 filas en el modo local.')
  const kept = cols.map((_, i) => i).filter(i => rows.some(row => {
    const cell = row[i]
    return cell !== null && cell !== undefined && String(cell).trim() !== ''
  }))
  cols = kept.map(i => cols[i])
  rows = rows.map(row => kept.map(i => row[i] ?? null))
  if (!cols.length || !rows.length) throw Error('La hoja seleccionada no contiene datos.')
  return { headers: cols, rows, sheetNames: sheets, selectedSheet: selected }
}

function parseCsv(content: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < content.length; i++) {
    const ch = content[i]
    if (ch === '"') {
      if (quoted && content[i + 1] === '"') { field += '"'; i++ }
      else if (quoted) quoted = false
      else if (!field) quoted = true
      else field += ch
    } else if (ch === delimiter && !quoted) {
      row.push(field); field = ''
    } else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && content[i + 1] === '\n') i++
      row.push(field); field = ''
      if (row.some(value => value.trim() !== '')) rows.push(row)
      row = []
      if (rows.length > MAX_ROWS + 1) throw Error('El CSV supera el máximo de filas.')
    } else {
      field += ch
    }
  }
  if (quoted) throw Error('El CSV contiene comillas sin cerrar.')
  row.push(field)
  if (row.some(value => value.trim() !== '')) rows.push(row)
  if (rows.length < 2) throw Error('El CSV no contiene suficientes datos.')
  if (rows[0].length > MAX_COLUMNS) throw Error('Máximo 200 columnas por archivo.')
  if (rows.some(row => row.length > rows[0].length)) throw Error('El CSV tiene filas con más columnas que su encabezado.')
  return rows
}

function detectDelimiter(text: string): string {
  const candidates = [',', ';', '\t', '|']
  const first = text.split(/\r?\n/).slice(0, 10).join('\n')
  const score = (delimiter: string) => {
    let hits = 0
    let quoted = false
    for (let i = 0; i < first.length; i++) {
      if (first[i] === '"') {
        if (quoted && first[i + 1] === '"') i++
        else quoted = !quoted
      } else if (first[i] === delimiter && !quoted) hits++
    }
    return hits
  }
  return candidates.sort((a, b) => score(b) - score(a))[0]
}

function csvCell(value: string): Cell {
  const text = value.trim()
  if (!text) return null
  if (/^[-+]?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][-+]?\d+)?$/.test(text)) {
    const number = Number(text)
    if (Number.isFinite(number)) return number
  }
  return value
}

async function loadCsv(file: File, sheet?: string): Promise<DataTable> {
  if (sheet && sheet !== 'Datos CSV') throw Error('El archivo CSV solo contiene una hoja.')
  const bytes = await file.arrayBuffer()
  let text: string
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  catch { text = new TextDecoder('windows-1252').decode(bytes) }
  text = text.replace(/^\uFEFF/, '')
  if (text.includes('\0')) throw Error('El CSV contiene bytes nulos.')
  const parsed = parseCsv(text, detectDelimiter(text))
  return normalizeTable(parsed[0], parsed.slice(1).map(row =>
    parsed[0].map((_, index) => csvCell(row[index] ?? ''))), ['Datos CSV'], 'Datos CSV')
}

async function loadExcel(file: File, requestedSheet?: string): Promise<DataTable> {
  const zip = new ZipReader(await file.arrayBuffer())
  if (!zip.has('[Content_Types].xml') || !zip.has('xl/workbook.xml')) {
    throw Error('Este archivo no tiene la estructura de un libro Excel válido.')
  }
  const workbook = xmlDocument(await zip.text('xl/workbook.xml'))
  const rels = xmlDocument(await zip.text('xl/_rels/workbook.xml.rels'))
  const relationships = new Map<string, string>()
  for (const rel of tags(rels, 'Relationship')) {
    if (rel.getAttribute('TargetMode') === 'External') continue
    const id = rel.getAttribute('Id')
    const target = rel.getAttribute('Target')
    if (id && target) relationships.set(id, normalPath(target))
  }
  const sheetElements = tags(workbook, 'sheet')
  const sheets = sheetElements.map(sheet => sheet.getAttribute('name') ?? '')
  if (!sheets.length || sheets.some(name => !name)) throw Error('El libro no contiene hojas válidas.')
  const selected = requestedSheet ?? sheets[0]
  const index = sheets.indexOf(selected)
  if (index === -1) throw Error('La hoja seleccionada no existe.')
  const rid = sheetElements[index].getAttribute('r:id') ??
    sheetElements[index].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')
  const path = rid ? relationships.get(rid) : undefined
  if (!path || !path.startsWith('xl/worksheets/') || !zip.has(path)) throw Error('No se puede abrir la hoja seleccionada.')

  const shared: string[] = []
  if (zip.has('xl/sharedStrings.xml')) {
    const document = xmlDocument(await zip.text('xl/sharedStrings.xml'))
    for (const item of tags(document, 'si')) shared.push(xmlText(item))
  }
  let styles: Document | undefined
  if (zip.has('xl/styles.xml')) styles = xmlDocument(await zip.text('xl/styles.xml'))
  const dateStyles = detectDateStyles(styles)
  const use1904 = tags(workbook, 'workbookPr').some(element =>
    ['true', '1'].includes(element.getAttribute('date1904') ?? ''))
  const xml = xmlDocument(await zip.text(path))
  const sheetData = tags(xml, 'sheetData')[0]
  if (!sheetData) throw Error('La hoja Excel no contiene datos.')
  const data: Cell[][] = []
  for (const row of Array.from(sheetData.children)) {
    if (row.localName !== 'row') continue
    if (data.length > MAX_ROWS + 2) throw Error('El Excel supera el máximo de filas.')
    const cells: Cell[] = []
    let nextCol = 0
    for (const cell of Array.from(row.children)) {
      if (cell.localName !== 'c') continue
      const reference = cell.getAttribute('r')
      const index = reference ? colIndex(reference) : nextCol
      nextCol = index + 1
      if (index >= MAX_COLUMNS) throw Error('El Excel supera el máximo de 200 columnas.')
      const type = cell.getAttribute('t')
      const cached = direct(cell, 'v')?.textContent ?? ''
      const inline = direct(cell, 'is')
      let value: Cell = null
      if (type === 'inlineStr') value = inline ? xmlText(inline) : ''
      else if (type === 's') value = shared[Number(cached)] ?? ''
      else if (type === 'str') value = cached
      else if (type === 'b') value = cached === '1'
      else if (type === 'e') value = null
      else if (type === 'd') value = cached
      else if (cached) {
        const number = Number(cached)
        value = Number.isFinite(number) ? number : cached
        if (typeof value === 'number' && dateStyles.has(Number(cell.getAttribute('s') ?? '0'))) {
          value = excelDate(value, use1904)
        }
      }
      cells[index] = value
    }
    if (cells.some(value => value !== null && value !== undefined && value !== '')) data.push(cells)
  }
  if (data.length < 2) throw Error('La hoja Excel no contiene filas de datos.')
  const width = Math.max(data[0].length, ...data.slice(1).map(row => row.length))
  if (width > MAX_COLUMNS) throw Error('Se admiten como máximo 200 columnas.')
  return normalizeTable(
    Array.from({ length: width }, (_, index) => data[0][index] ?? null),
    data.slice(1).map(row => Array.from({ length: width }, (_, index) => row[index] ?? null)),
    sheets, selected,
  )
}

/** Always reads file bytes in the browser; no fetch, XHR, beacons or backend. */
export async function readLocalFile(file: File, sheet?: string): Promise<DataTable> {
  if (!file.size) throw Error('El archivo está vacío.')
  if (file.size > LIMIT_BYTES) throw Error('El archivo supera el límite de 10 MiB.')
  if (/\.csv$/i.test(file.name)) return loadCsv(file, sheet)
  if (XLSX_MIME.test(file.name)) return loadExcel(file, sheet)
  throw Error('Se admiten archivos .xlsx, .xlsm y .csv.')
}
