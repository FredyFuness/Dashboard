import Brand from './Brand'

export default function Navbar({ active }: { active: boolean }) {
  return (
    <header className="site-navbar no-print">
      <nav className="nav-inner" aria-label="Navegación principal">
        <a href="#inicio" className="nav-brand" aria-label="Dashboard, ir al inicio">
          <Brand />
        </a>
        <div className="nav-links">
          <a href={active ? '#resumen' : '#funciones'}>{active ? 'Resumen' : 'Funciones'}</a>
          <a href={active ? '#graficos' : '#proceso'}>{active ? 'Gráficos' : 'Cómo funciona'}</a>
          <a href={active ? '#observaciones' : '#aplicaciones'}>{active ? 'Observaciones' : 'Aplicaciones'}</a>
        </div>
        <a className="nav-cta" href={active ? '#resumen' : '#subir-archivo'}>
          {active ? 'Ver mi análisis' : 'Empezar gratis'}
          <span aria-hidden="true">↗</span>
        </a>
      </nav>
    </header>
  )
}
