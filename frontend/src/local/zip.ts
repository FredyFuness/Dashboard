/** Small, bounded ZIP reader/writer for OOXML. No third-party scripts or uploads. */

const utf8 = new TextEncoder()
const MAX_MEMBERS = 1000
const MAX_EXPANDED = 80 * 1024 * 1024
const MAX_MEMBER = 25 * 1024 * 1024

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let value = n
  for (let i = 0; i < 8; i++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  return value >>> 0
})

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of data) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

const u16 = (view: DataView, offset: number) => view.getUint16(offset, true)
const u32 = (view: DataView, offset: number) => view.getUint32(offset, true)

interface Entry {
  name: string
  compressed: number
  expanded: number
  method: number
  flags: number
  checksum: number
  offset: number
}

export class ZipReader {
  private readonly bytes: Uint8Array
  private readonly view: DataView
  private readonly entries = new Map<string, Entry>()

  constructor(buffer: ArrayBuffer) {
    this.bytes = new Uint8Array(buffer)
    this.view = new DataView(buffer)
    const length = buffer.byteLength
    let eocd = -1
    for (let i = length - 22; i >= Math.max(0, length - 65557); i--) {
      if (u32(this.view, i) === 0x06054b50 && i + 22 + u16(this.view, i + 20) === length) {
        eocd = i
        break
      }
    }
    if (eocd < 0) throw Error('No se encontró una estructura ZIP válida.')
    const count = u16(this.view, eocd + 10)
    const start = u32(this.view, eocd + 16)
    const directorySize = u32(this.view, eocd + 12)
    if (
      u16(this.view, eocd + 4) !== 0 ||
      u16(this.view, eocd + 6) !== 0 ||
      u16(this.view, eocd + 8) !== count ||
      count > MAX_MEMBERS ||
      count === 0 ||
      count === 0xffff ||
      start === 0xffffffff ||
      directorySize === 0xffffffff ||
      start + directorySize > eocd
    ) throw Error('El archivo comprimido no es compatible o supera los límites de seguridad.')

    let cursor = start
    let expandedTotal = 0
    for (let i = 0; i < count; i++) {
      if (cursor + 46 > length || u32(this.view, cursor) !== 0x02014b50) throw Error('Directorio ZIP no válido.')
      const flags = u16(this.view, cursor + 8)
      const method = u16(this.view, cursor + 10)
      const compressed = u32(this.view, cursor + 20)
      const expanded = u32(this.view, cursor + 24)
      const nameLen = u16(this.view, cursor + 28)
      const extraLen = u16(this.view, cursor + 30)
      const commentLen = u16(this.view, cursor + 32)
      const offset = u32(this.view, cursor + 42)
      const nameStart = cursor + 46
      if (nameStart + nameLen + extraLen + commentLen > length) throw Error('Entrada ZIP incompleta.')
      const name = new TextDecoder('utf-8').decode(this.bytes.subarray(nameStart, nameStart + nameLen))
      if (
        !name ||
        name.includes('\\') ||
        name.startsWith('/') ||
        name.split('/').includes('..') ||
        (flags & 1) !== 0 ||
        ![0, 8].includes(method) ||
        expanded === 0xffffffff ||
        compressed === 0xffffffff ||
        offset === 0xffffffff ||
        expanded > MAX_MEMBER
      ) throw Error('El archivo ZIP contiene entradas no compatibles o inseguras.')
      expandedTotal += expanded
      if (expandedTotal > MAX_EXPANDED) throw Error('El archivo comprimido supera el límite de expansión.')
      if (this.entries.has(name)) throw Error('El archivo ZIP contiene entradas duplicadas.')
      this.entries.set(name, {
        name, compressed, expanded, method, flags,
        checksum: u32(this.view, cursor + 16), offset,
      })
      cursor = nameStart + nameLen + extraLen + commentLen
    }
    if (cursor !== start + directorySize) throw Error('Directorio ZIP inconsistente.')
  }

  has(name: string) { return this.entries.has(name) }

  async read(name: string): Promise<Uint8Array> {
    const entry = this.entries.get(name)
    if (!entry) throw Error('Falta un componente del archivo Excel: ' + name)
    if (entry.offset + 30 > this.bytes.length || u32(this.view, entry.offset) !== 0x04034b50) {
      throw Error('Cabecera ZIP local no válida.')
    }
    const fileStart = entry.offset + 30 +
      u16(this.view, entry.offset + 26) + u16(this.view, entry.offset + 28)
    if (fileStart + entry.compressed > this.bytes.length) throw Error('Entrada ZIP truncada.')
    const compressed = this.bytes.slice(fileStart, fileStart + entry.compressed)
    let result: Uint8Array
    if (entry.method === 0) {
      result = compressed
    } else {
      if (!('DecompressionStream' in window)) {
        throw Error('Este navegador no permite leer Excel localmente. Podés elegir el modo servidor.')
      }
      let stream: ReadableStream<Uint8Array>
      try {
        stream = new Blob([compressed.buffer as ArrayBuffer]).stream()
          .pipeThrough(new DecompressionStream('deflate-raw')) as ReadableStream<Uint8Array>
      } catch {
        throw Error('Este navegador no admite la descompresión local de Excel.')
      }
      const reader = stream.getReader()
      const chunks: Uint8Array[] = []
      let size = 0
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          size += value.byteLength
          if (size > entry.expanded || size > MAX_MEMBER) {
            await reader.cancel()
            throw Error('El archivo excede los límites de seguridad del modo local.')
          }
          chunks.push(value)
        }
      } catch (err) {
        throw err instanceof Error ? err : Error('No se pudo descomprimir el Excel.')
      }
      result = new Uint8Array(size)
      let position = 0
      for (const chunk of chunks) { result.set(chunk, position); position += chunk.length }
    }
    if (result.length !== entry.expanded || crc32(result) !== entry.checksum) {
      throw Error('Los datos del archivo comprimido están dañados.')
    }
    return result
  }

  async text(name: string): Promise<string> {
    return new TextDecoder('utf-8', { fatal: true }).decode(await this.read(name))
  }
}

const put16 = (view: DataView, offset: number, value: number) => view.setUint16(offset, value, true)
const put32 = (view: DataView, offset: number, value: number) => view.setUint32(offset, value >>> 0, true)

/** Writes a standards-compliant ZIP with stored entries; small summary exports only. */
export function makeZip(files: Array<{ name: string; content: string }>): Uint8Array {
  if (files.length > MAX_MEMBERS) throw Error('Demasiados elementos de exportación.')
  const entries = files.map((file) => {
    const name = utf8.encode(file.name)
    const data = utf8.encode(file.content)
    return { name, data, checksum: crc32(data) }
  })
  const size = entries.reduce((total, entry) =>
    total + 30 + entry.name.length + entry.data.length + 46 + entry.name.length, 22)
  if (size > MAX_EXPANDED) throw Error('El reporte es demasiado grande para la exportación local.')
  const output = new Uint8Array(size)
  const view = new DataView(output.buffer)
  let cursor = 0
  const locations: number[] = []

  for (const entry of entries) {
    locations.push(cursor)
    put32(view, cursor, 0x04034b50)
    put16(view, cursor + 4, 20)
    put16(view, cursor + 6, 0x0800)
    put16(view, cursor + 8, 0)
    put32(view, cursor + 14, entry.checksum)
    put32(view, cursor + 18, entry.data.length)
    put32(view, cursor + 22, entry.data.length)
    put16(view, cursor + 26, entry.name.length)
    output.set(entry.name, cursor + 30)
    output.set(entry.data, cursor + 30 + entry.name.length)
    cursor += 30 + entry.name.length + entry.data.length
  }
  const directoryStart = cursor
  entries.forEach((entry, index) => {
    put32(view, cursor, 0x02014b50)
    put16(view, cursor + 4, 20)
    put16(view, cursor + 6, 20)
    put16(view, cursor + 8, 0x0800)
    put32(view, cursor + 16, entry.checksum)
    put32(view, cursor + 20, entry.data.length)
    put32(view, cursor + 24, entry.data.length)
    put16(view, cursor + 28, entry.name.length)
    put32(view, cursor + 42, locations[index])
    output.set(entry.name, cursor + 46)
    cursor += 46 + entry.name.length
  })
  const directorySize = cursor - directoryStart
  put32(view, cursor, 0x06054b50)
  put16(view, cursor + 8, entries.length)
  put16(view, cursor + 10, entries.length)
  put32(view, cursor + 12, directorySize)
  put32(view, cursor + 16, directoryStart)
  return output
}
