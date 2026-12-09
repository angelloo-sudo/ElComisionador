import { useEffect, useId, useRef, useState } from 'react'
import Icon from './Icon.jsx'

const DIAS_SEMANA = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do']
const FORMATO_MES = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' })
const FORMATO_FECHA = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })

function parsearFecha(valor) {
  if (!valor) return null
  const [anio, mes, dia] = valor.split('-').map(Number)
  return new Date(anio, mes - 1, dia)
}

function fechaISO(fecha) {
  const anio = fecha.getFullYear()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}

function moverMes(fecha, delta) {
  return new Date(fecha.getFullYear(), fecha.getMonth() + delta, 1)
}

export default function SelectorFecha({ value, onChange, label, required = false, ariaInvalid = false }) {
  const [abierto, setAbierto] = useState(false)
  const [mesVisible, setMesVisible] = useState(() => parsearFecha(value) ?? new Date())
  const contenedorRef = useRef(null)
  const botonRef = useRef(null)
  const calendarioId = useId()
  const fechaSeleccionada = parsearFecha(value)
  const hoy = new Date()
  const inicioMes = new Date(mesVisible.getFullYear(), mesVisible.getMonth(), 1)
  const desplazamiento = (inicioMes.getDay() + 6) % 7
  const inicioGrilla = new Date(mesVisible.getFullYear(), mesVisible.getMonth(), 1 - desplazamiento)
  const dias = Array.from({ length: 42 }, (_, indice) => {
    const fecha = new Date(inicioGrilla.getFullYear(), inicioGrilla.getMonth(), inicioGrilla.getDate() + indice)
    return {
      fecha,
      iso: fechaISO(fecha),
      delMes: fecha.getMonth() === mesVisible.getMonth(),
      seleccionada: fechaSeleccionada ? fechaISO(fechaSeleccionada) === fechaISO(fecha) : false,
      hoy: fechaISO(fecha) === fechaISO(hoy),
    }
  })

  useEffect(() => {
    if (!abierto) return undefined
    const cerrarFuera = (e) => {
      if (!contenedorRef.current?.contains(e.target)) setAbierto(false)
    }
    const cerrarEscape = (e) => {
      if (e.key === 'Escape') {
        setAbierto(false)
        botonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', cerrarFuera)
    document.addEventListener('focusin', cerrarFuera)
    document.addEventListener('keydown', cerrarEscape)
    return () => {
      document.removeEventListener('pointerdown', cerrarFuera)
      document.removeEventListener('focusin', cerrarFuera)
      document.removeEventListener('keydown', cerrarEscape)
    }
  }, [abierto])

  function abrir() {
    setMesVisible(fechaSeleccionada ?? new Date())
    setAbierto(true)
  }

  function elegir(fecha) {
    onChange(fechaISO(fecha))
    setAbierto(false)
    botonRef.current?.focus()
  }

  function limpiar() {
    onChange('')
    setAbierto(false)
    botonRef.current?.focus()
  }

  return (
    <div className="selector-fecha" ref={contenedorRef}>
      <button
        ref={botonRef}
        type="button"
        className={`selector-fecha-boton${value ? '' : ' vacio'}`}
        aria-label={value ? `${label}: ${FORMATO_FECHA.format(fechaSeleccionada)}` : `Elegir ${label.toLowerCase()}`}
        aria-required={required}
        aria-invalid={ariaInvalid}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-controls={calendarioId}
        onClick={() => abierto ? setAbierto(false) : abrir()}
      >
        <span>{fechaSeleccionada ? fechaISO(fechaSeleccionada).split('-').reverse().join('/') : 'dd/mm/aaaa'}</span>
        <Icon nombre="down" tamano={16} />
      </button>
      {abierto && (
        <div id={calendarioId} className="selector-fecha-calendario" role="dialog" aria-label={`Calendario: ${label}`}>
          <div className="selector-fecha-cabecera">
            <button type="button" aria-label="Mes anterior" onClick={() => setMesVisible((mes) => moverMes(mes, -1))}>
              <Icon nombre="right" tamano={16} />
            </button>
            <strong>{FORMATO_MES.format(mesVisible)}</strong>
            <button type="button" aria-label="Mes siguiente" onClick={() => setMesVisible((mes) => moverMes(mes, 1))}>
              <Icon nombre="right" tamano={16} />
            </button>
          </div>
          <div className="selector-fecha-grilla">
            {DIAS_SEMANA.map((dia) => <span className="selector-fecha-dia-semana" key={dia}>{dia}</span>)}
            {dias.map(({ fecha, iso, delMes, seleccionada, hoy: esHoy }) => (
              <button
                type="button"
                key={iso}
                className={`selector-fecha-dia${delMes ? '' : ' otro-mes'}${seleccionada ? ' seleccionada' : ''}${esHoy ? ' hoy' : ''}`}
                aria-label={FORMATO_FECHA.format(fecha)}
                aria-pressed={seleccionada}
                onClick={() => elegir(fecha)}
              >
                {fecha.getDate()}
              </button>
            ))}
          </div>
          <div className="selector-fecha-pie">
            <button type="button" onClick={limpiar}>Limpiar</button>
            <button type="button" onClick={() => elegir(new Date())}>Hoy</button>
          </div>
        </div>
      )}
    </div>
  )
}
