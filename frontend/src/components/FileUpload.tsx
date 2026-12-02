import { useRef, useState } from 'react'

interface Props {
  onFileSelected: (file: File) => void
  disabled?: boolean
}

const ACCEPTED = '.xlsx,.xlsm,.csv'
const MAX_FILE_BYTES = 10 * 1024 * 1024

export default function FileUpload({ onFileSelected, disabled }: Props) {
  const [isDragging, setIsDragging] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0]
    if (!file || disabled) return

    if (!/\.(xlsx|xlsm|csv)$/i.test(file.name)) {
      setLocalError('Seleccioná un archivo Excel (.xlsx, .xlsm) o CSV (.csv).')
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      setLocalError('El archivo supera el límite de 10 MiB.')
      return
    }

    setLocalError(null)
    onFileSelected(file)
  }

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label="Seleccionar archivo Excel o CSV"
      aria-disabled={disabled}
      className={`upload-zone${isDragging ? ' dragging' : ''}${disabled ? ' disabled' : ''}`}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled) setIsDragging(true)
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setIsDragging(false)
        handleFiles(e.dataTransfer.files)
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED}
        hidden
        disabled={disabled}
        onChange={(e) => {
          handleFiles(e.target.files)
          e.target.value = ''
        }}
      />
      <span className="upload-icon" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path d="M16 23V6M9 13l7-7 7 7" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M5 22v4c0 1 .8 2 2 2h18c1.2 0 2-1 2-2v-4" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round"/>
        </svg>
      </span>
      <p className="upload-title">Arrastrá un archivo Excel o CSV aquí</p>
      <p className="upload-subtitle">Excel .xlsx / .xlsm · CSV .csv · Máximo 10 MiB</p>
      <span className="upload-choose">Seleccionar archivo <span aria-hidden="true">↗</span></span>
      {localError && <p className="status error" role="alert">{localError}</p>}
    </div>
  )
}
