import { useEffect, useRef, useState } from 'react'

const FRAMES = 6
const stages = [
  { label: '01 / IMPORTAR', heading: 'Todo empieza con tus datos.', copy: 'Seleccioná tu archivo. Interpretamos las columnas y la estructura de tu tabla.' },
  { label: '02 / DESCUBRIR', heading: 'Los números encuentran su historia.', copy: 'Explorá indicadores, gráficos y patrones a partir de una sola hoja.' },
  { label: '03 / PRESENTAR', heading: 'De la información a la claridad.', copy: 'Organizá el resultado y compartí un reporte sin reconstruirlo desde cero.' },
]

const getFrameUrl = (index: number) =>
  `${import.meta.env.BASE_URL}sequence/frame-${String(index + 1).padStart(2, '0')}.svg`

export default function ScrollSequence() {
  const sectionRef = useRef<HTMLElement>(null)
  const [frame, setFrame] = useState(0)
  const [reduceMotion, setReduceMotion] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncMotion = () => setReduceMotion(media.matches)
    syncMotion()
    media.addEventListener('change', syncMotion)
    return () => media.removeEventListener('change', syncMotion)
  }, [])

  useEffect(() => {
    const images = Array.from({ length: FRAMES }, (_, i) => {
      const item = new Image()
      item.src = getFrameUrl(i)
      return item
    })
    void images
    if (reduceMotion) {
      return
    }

    let scheduled = false
    const update = () => {
      scheduled = false
      const section = sectionRef.current
      if (!section) return
      const rect = section.getBoundingClientRect()
      const scrollDistance = Math.max(rect.height - window.innerHeight, 1)
      const progress = Math.min(1, Math.max(0, -rect.top / scrollDistance))
      setFrame(Math.min(FRAMES - 1, Math.round(progress * (FRAMES - 1))))
    }

    const onScroll = () => {
      if (scheduled) return
      scheduled = true
      window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [reduceMotion])

  const currentFrame = reduceMotion ? FRAMES - 1 : frame
  const stage = stages[Math.min(stages.length - 1, Math.floor(currentFrame / 2))]

  return (
    <section className="sequence-section" id="proceso" ref={sectionRef} aria-label="Proceso visual de creación de un dashboard">
      <div className="sequence-sticky page-container">
        <div className="sequence-copy">
          <span className="section-overline">EL PROCESO · EN MOVIMIENTO</span>
          <div className="sequence-step">{stage.label}</div>
          <h2>{stage.heading}</h2>
          <p>{stage.copy}</p>
          <div className="sequence-progress" role="progressbar" aria-label="Progreso de la secuencia visual" aria-valuenow={currentFrame + 1} aria-valuemin={1} aria-valuemax={FRAMES}>
            <span style={{ width: `${((currentFrame + 1) / FRAMES) * 100}%` }} />
          </div>
          <span className="sequence-hint">{reduceMotion ? 'Vista final de la secuencia' : 'Desplazate para explorar la transformación'}</span>
        </div>
        <div className="sequence-visual">
          <div className="sequence-shell">
            <div className="sequence-topline"><span className="live-dot" /> PROCESO VISUAL <span>0{currentFrame + 1} / 0{FRAMES}</span></div>
            <img
              src={getFrameUrl(currentFrame)}
              width="800"
              height="520"
              alt="Secuencia ilustrativa de una tabla que se transforma en un panel con indicadores y gráficos"
              className="sequence-image"
            />
          </div>
          <div className="sequence-glow" aria-hidden="true" />
        </div>
      </div>
    </section>
  )
}
