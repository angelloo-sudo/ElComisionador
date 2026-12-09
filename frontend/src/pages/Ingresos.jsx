// Epica 6: US34 (cobro de encomienda), US36 (historial), US37 (detalle), US38 (modificar) y US39 (anular).
// Los cobros se registran solos al llegar el pasajero a destino y al entregarse la encomienda (US35).
// El cobro de una encomienda tambien se puede registrar a mano antes de entregarla (US34).
import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client.js'
import Icon from '../components/Icon.jsx'
import SelectorDesplegable from '../components/SelectorDesplegable.jsx'
import SelectorFecha from '../components/SelectorFecha.jsx'
import { Alerta, Campo, Toast } from '../components/ui.jsx'
import IngresoDetalleModal from '../components/ingresos/IngresoDetalleModal.jsx'
import IngresoFormModal from '../components/ingresos/IngresoFormModal.jsx'
import AnularIngresoModal from '../components/ingresos/AnularIngresoModal.jsx'
import CobroEncomiendaModal from '../components/ingresos/CobroEncomiendaModal.jsx'
import { formatoFechaISO, formatoMoneda } from '../utils/gastos.js'

const FILTROS_VACIOS = { desde: '', hasta: '', forma_pago: '', tipo: '', estado: 'activo' }
export const FORMAS = { efectivo: 'Efectivo', transferencia: 'Transferencia' }
export const SERVICIOS = { pasajero: 'Pasajero', encomienda: 'Encomienda' }

export default function Ingresos() {
  const [datos, setDatos] = useState({ ingresos: [], resumen: { cantidad: 0, total: '0.00' } })
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const [aplicados, setAplicados] = useState(FILTROS_VACIOS)
  const [errorFiltros, setErrorFiltros] = useState(null)
  const [detalleId, setDetalleId] = useState(null)
  const [aModificar, setAModificar] = useState(null)
  const [aAnular, setAAnular] = useState(null)
  const [cobrando, setCobrando] = useState(false)
  const [toast, setToast] = useState(null)
  const cerrarToast = useCallback(() => setToast(null), [])

  const hayFiltros = Object.entries(aplicados).some(([k, v]) => v && !(k === 'estado' && v === 'activo'))

  const cargar = useCallback((f) => {
    setCargando(true); setError(null)
    const params = new URLSearchParams()
    Object.entries(f).forEach(([k, v]) => { if (v) params.set(k, v) })
    return api.get(`/finanzas/ingresos?${params.toString()}`).then(setDatos).catch((e) => setError(e.message)).finally(() => setCargando(false))
  }, [])
  useEffect(() => { cargar(aplicados) }, [cargar, aplicados])

  function buscar(e) {
    e.preventDefault()
    if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta) { setErrorFiltros('La fecha "desde" no puede ser posterior a "hasta".'); return }
    setErrorFiltros(null); setAplicados(filtros)
  }
  function limpiar() { setErrorFiltros(null); setFiltros(FILTROS_VACIOS); setAplicados(FILTROS_VACIOS) }

  function guardado() {
    setAModificar(null); setDetalleId(null); cargar(aplicados)
    setToast({ titulo: 'Ingreso modificado', texto: 'Los cambios se guardaron y el total se actualizó.' })
  }
  function anulado() {
    setAAnular(null); setDetalleId(null); cargar(aplicados)
    setToast({ titulo: 'Ingreso anulado', texto: 'Ya no suma en los totales de ingresos.' })
  }
  function cobrado(ingreso) {
    setCobrando(false); cargar(aplicados)
    setToast({ titulo: 'Cobro registrado correctamente', texto: `Se sumaron ${formatoMoneda(ingreso.monto)} a tus ingresos y la encomienda quedó pagada.` })
  }

  return (
    <section>
      <div className="barra-pagina">
        <div>
          <h2>Mis ingresos</h2>
          <p>Los cobros se registran solos cuando el pasajero llega a destino y cuando entregás una encomienda. Si te pagan una encomienda antes, registralo a mano.</p>
        </div>
        <button type="button" className="btn btn-primario" onClick={() => setCobrando(true)}>
          <Icon nombre="plus" tamano={16} /> Registrar cobro de encomienda
        </button>
      </div>

      <form className="card filtros-gastos filtros-ingresos" onSubmit={buscar}>
        <Campo label="Desde" icono="calendar">
          <SelectorFecha
            label="Desde"
            value={filtros.desde}
            onChange={(valor) => setFiltros((f) => ({ ...f, desde: valor }))}
          />
        </Campo>
        <Campo label="Hasta" icono="calendar">
          <SelectorFecha
            label="Hasta"
            value={filtros.hasta}
            onChange={(valor) => setFiltros((f) => ({ ...f, hasta: valor }))}
          />
        </Campo>
        <Campo label="Forma de pago">
          <SelectorDesplegable
            opciones={[{ value: '', label: 'Todas' }, { value: 'efectivo', label: 'Efectivo' }, { value: 'transferencia', label: 'Transferencia' }]}
            value={filtros.forma_pago}
            onChange={(valor) => setFiltros((f) => ({ ...f, forma_pago: valor }))}
            label="Forma de pago"
          />
        </Campo>
        <Campo label="Concepto de viaje">
          <SelectorDesplegable
            opciones={[{ value: '', label: 'Todos' }, { value: 'pasajero', label: 'Pasajeros' }, { value: 'encomienda', label: 'Encomiendas' }]}
            value={filtros.tipo}
            onChange={(valor) => setFiltros((f) => ({ ...f, tipo: valor }))}
            label="Concepto de viaje"
          />
        </Campo>
        <Campo label="Estado">
          <SelectorDesplegable
            opciones={[{ value: 'activo', label: 'Vigentes' }, { value: 'anulado', label: 'Anulados' }, { value: 'todos', label: 'Todos' }]}
            value={filtros.estado}
            onChange={(valor) => setFiltros((f) => ({ ...f, estado: valor }))}
            label="Estado"
          />
        </Campo>
        <div className="acciones">
          <button type="submit" className="btn btn-primario"><Icon nombre="search" tamano={16} /> Buscar</button>
          {hayFiltros && <button type="button" className="btn" onClick={limpiar}>Limpiar</button>}
        </div>
      </form>

      {errorFiltros && <Alerta tipo="error" titulo="Revisá los filtros">{errorFiltros}</Alerta>}
      {error && <Alerta tipo="error" titulo="No se pudieron cargar los ingresos">{error}</Alerta>}

      <div className="gastos-resumen" aria-live="polite">
        <div><span>Total de ingresos</span><strong>{formatoMoneda(datos.resumen.total)}</strong></div>
        <div><span>Cobros vigentes</span><strong>{datos.resumen.cantidad}</strong></div>
      </div>

      <div className="card tabla-wrap">
        {cargando ? <p className="vacio">Cargando ingresos...</p> : datos.ingresos.length === 0 ? (
          <p className="vacio">No se encontraron ingresos registrados</p>
        ) : (
          <table className="tabla">
            <thead><tr><th>Fecha</th><th>Concepto</th><th>Cliente</th><th>Pago</th><th className="num">Monto</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              {datos.ingresos.map((i) => (
                <tr key={i.id} className={i.estado === 'anulado' ? 'fila-baja' : ''}>
                  <td>{formatoFechaISO(i.fecha)}</td>
                  <td>{i.concepto}</td>
                  <td>{i.cliente || '-'}</td>
                  <td>{FORMAS[i.forma_pago] ?? '-'}</td>
                  <td className="num">{formatoMoneda(i.monto)}</td>
                  <td>{i.estado === 'anulado' ? <span className="badge punto gris">Anulado</span> : <span className="badge punto verde">Vigente</span>}</td>
                  <td>
                    <div className="acciones-fila">
                      <button type="button" className="btn btn-chico" onClick={() => setDetalleId(i.id)}>Ver detalle</button>
                      {i.estado === 'activo' && (
                        <>
                          <button type="button" className="btn btn-chico" onClick={() => setAModificar(i)}><Icon nombre="pencil" tamano={13} /> Modificar</button>
                          <button type="button" className="btn btn-chico btn-peligro" onClick={() => setAAnular(i)}>Anular</button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {detalleId && (
        <IngresoDetalleModal id={detalleId} onClose={() => setDetalleId(null)}
          onModificar={(i) => { setDetalleId(null); setAModificar(i) }} onAnular={(i) => { setDetalleId(null); setAAnular(i) }} />
      )}
      {aModificar && <IngresoFormModal ingreso={aModificar} onClose={() => setAModificar(null)} onGuardado={guardado} />}
      {aAnular && <AnularIngresoModal ingreso={aAnular} onClose={() => setAAnular(null)} onAnulado={anulado} />}
      {cobrando && <CobroEncomiendaModal onClose={() => setCobrando(false)} onRegistrado={cobrado} />}
      {toast && <Toast titulo={toast.titulo} texto={toast.texto} onClose={cerrarToast} />}
    </section>
  )
}
