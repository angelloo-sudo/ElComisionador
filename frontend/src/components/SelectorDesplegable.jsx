import { useEffect, useId, useRef, useState } from 'react'
import Icon from './Icon.jsx'

export default function SelectorDesplegable({
  opciones,
  value,
  onChange,
  error,
  autoFocus,
  label,
  placeholder = 'Seleccioná una opción',
}) {
  const [abierto, setAbierto] = useState(false)
  const [indiceActivo, setIndiceActivo] = useState(0)
  const contenedorRef = useRef(null)
  const botonRef = useRef(null)
  const listaRef = useRef(null)
  const listaId = useId()
  const indiceSeleccionado = opciones.findIndex((opcion) => opcion.value === value)
  const seleccionado = opciones[indiceSeleccionado]

  useEffect(() => {
    if (!abierto) return undefined
    const cerrarFuera = (e) => {
      if (!contenedorRef.current?.contains(e.target)) setAbierto(false)
    }
    document.addEventListener('pointerdown', cerrarFuera)
    return () => document.removeEventListener('pointerdown', cerrarFuera)
  }, [abierto])

  useEffect(() => {
    if (abierto) listaRef.current?.children[indiceActivo]?.scrollIntoView?.({ block: 'nearest' })
  }, [abierto, indiceActivo])

  function abrir(indice = indiceSeleccionado >= 0 ? indiceSeleccionado : 0) {
    setIndiceActivo(indice)
    setAbierto(true)
  }

  function elegir(tipo) {
    onChange(tipo.value)
    setAbierto(false)
    botonRef.current?.focus()
  }

  function handleKeyDown(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (opciones.length === 0) {
        setAbierto(true)
        return
      }
      if (!abierto) {
        abrir(e.key === 'ArrowUp' && indiceSeleccionado < 0 ? opciones.length - 1 : undefined)
        return
      }
      const direccion = e.key === 'ArrowDown' ? 1 : -1
      setIndiceActivo((indice) => (indice + direccion + opciones.length) % opciones.length)
    } else if (e.key === 'Enter' && abierto) {
      e.preventDefault()
      if (opciones[indiceActivo]) elegir(opciones[indiceActivo])
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      setAbierto(false)
    }
  }

  return (
    <div className={`menu-select${error ? ' tiene-error' : ''}`} ref={contenedorRef}>
      <button
        ref={botonRef}
        type="button"
        className={`menu-select-boton${seleccionado ? '' : ' vacio'}`}
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={listaId}
        aria-activedescendant={abierto && opciones.length > 0 ? `${listaId}-${indiceActivo}` : undefined}
        aria-invalid={Boolean(error)}
        onClick={() => abierto ? setAbierto(false) : abrir()}
        onKeyDown={handleKeyDown}
        autoFocus={autoFocus}
      >
        <span>{seleccionado?.label ?? placeholder}</span>
        <Icon nombre="down" tamano={16} />
      </button>
      {abierto && (
        <div id={listaId} className="menu-select-opciones" role="listbox" ref={listaRef}>
          {opciones.length === 0 ? <div className="menu-select-vacio">No hay opciones disponibles</div> : opciones.map((opcion, indice) => (
            <div
              id={`${listaId}-${indice}`}
              key={opcion.value || 'opcion-vacia'}
              role="option"
              aria-selected={opcion.value === value}
              className={`${indice === indiceActivo ? 'activa ' : ''}${opcion.value === value ? 'seleccionada' : ''}`}
              onMouseEnter={() => setIndiceActivo(indice)}
              onClick={() => elegir(opcion)}
            >
              {opcion.label}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
