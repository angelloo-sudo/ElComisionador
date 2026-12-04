// US34 - Registrar el cobro de una encomienda.
// Paso 1: elegir una encomienda propia sin pagar, ver sus datos y el pago informado por el cliente,
//         y cargar monto, fecha y metodo de pago (todos obligatorios).
// Paso 2: resumen del cobro para verificar antes de confirmar.
import { useEffect, useState } from 'react'
import { api } from '../../api/client.js'
import Icon from '../Icon.jsx'
import { Alerta, Campo, Modal } from '../ui.jsx'
import { hoyEnCordoba } from '../../utils/estadoViaje.js'
import { formatoFechaHora, formatoFechaISO, formatoMoneda } from '../../utils/gastos.js'
import { codigoViaje } from '../../pages/ViajeNuevo.jsx'

const FORMAS = { efectivo: 'Efectivo', transferencia: 'Transferencia' }
const nombre = (n, a) => [n, a].filter(Boolean).join(' ') || '-'

function Fila({ etiqueta, children }) {
  return <div className="resumen-fila"><span>{etiqueta}</span><strong>{children || '-'}</strong></div>
}

function estadoEnvio(e) {
  if (e.entregada_en) return `Entregada el ${formatoFechaHora(e.entregada_en)}`
  if (e.retirada_en) return `Retirada el ${formatoFechaHora(e.retirada_en)}`
  return 'Pendiente de retiro'
}

export default function CobroEncomiendaModal({ onClose, onRegistrado }) {
  const [encomiendas, setEncomiendas] = useState(null)
  const [errorCarga, setErrorCarga] = useState(null)
  const [seleccionId, setSeleccionId] = useState('')
  const [form, setForm] = useState({ monto: '', fecha: hoyEnCordoba(), forma_pago: '' })
  const [errores, setErrores] = useState({})
  const [paso, setPaso] = useState('datos')
  const [errorGeneral, setErrorGeneral] = useState(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    api.get('/finanzas/ingresos/encomiendas-pendientes')
      .then((r) => setEncomiendas(r.encomiendas))
      .catch((e) => setErrorCarga(e.message))
  }, [])

  const seleccion = encomiendas?.find((e) => String(e.id) === String(seleccionId)) ?? null

  function elegir(id) {
    setSeleccionId(id)
    setErrores((e) => ({ ...e, encomienda: undefined }))
    const e = encomiendas.find((x) => String(x.id) === String(id))
    // Se precargan el monto acordado y el metodo de pago que informo el cliente; se pueden cambiar.
    if (e) setForm((f) => ({ ...f, monto: e.monto && Number(e.monto) > 0 ? e.monto : '', forma_pago: e.forma_pago ?? '' }))
  }
  function cambiar(campo, valor) { setForm((f) => ({ ...f, [campo]: valor })); setErrores((e) => ({ ...e, [campo]: undefined })) }

  function continuar(e) {
    e.preventDefault()
    const err = {}
    if (!seleccion) err.encomienda = 'Elegí la encomienda que querés cobrar'
    const monto = String(form.monto).trim()
    if (!monto) err.monto = 'El monto es obligatorio'
    else if (!/^\d+(\.\d{1,2})?$/.test(monto) || Number(monto) <= 0) err.monto = 'El monto debe ser un número mayor a cero, con hasta 2 decimales'
    else if (Number(monto) > 9_999_999_999.99) err.monto = 'El monto es demasiado grande'
    if (!form.fecha) err.fecha = 'La fecha es obligatoria'
    else if (form.fecha > hoyEnCordoba()) err.fecha = 'La fecha no puede ser posterior a hoy'
    if (!form.forma_pago) err.forma_pago = 'Elegí el método de pago'
    setErrores(err)
    if (Object.keys(err).length) return
    setErrorGeneral(null)
    setPaso('resumen')
  }

  async function confirmar() {
    setGuardando(true); setErrorGeneral(null)
    try {
      const r = await api.post('/finanzas/ingresos/encomienda', {
        solicitud_id: seleccion.id, monto: String(form.monto).trim(), fecha: form.fecha, forma_pago: form.forma_pago,
      })
      onRegistrado(r.ingreso)
    } catch (er) { setErrorGeneral(er.message); setGuardando(false); setPaso('datos') }
  }

  return (
    <Modal ancho cerrarAlClickFuera={false} onClose={guardando ? undefined : onClose}>
      <h2>Registrar cobro de encomienda</h2>
      {errorCarga && <Alerta tipo="error" titulo="No se pudieron cargar las encomiendas">{errorCarga}</Alerta>}
      {!encomiendas && !errorCarga && <p>Cargando encomiendas...</p>}
      {encomiendas && encomiendas.length === 0 && (
        <>
          <p>No tenés encomiendas pendientes de pago. Solo se pueden cobrar encomiendas aceptadas que todavía no tengan un cobro registrado.</p>
          <div className="modal-acciones"><button type="button" className="btn btn-primario" onClick={onClose}>Cerrar</button></div>
        </>
      )}

      {encomiendas && encomiendas.length > 0 && paso === 'datos' && (
        <form onSubmit={continuar} noValidate className="form-modal">
          <p>Elegí la encomienda y cargá los datos del cobro. Todos los campos son obligatorios.</p>
          {errorGeneral && <Alerta tipo="error" titulo="No se pudo registrar el cobro">{errorGeneral}</Alerta>}
          <Campo label="Encomienda" requerido error={errores.encomienda}>
            <select value={seleccionId} onChange={(e) => elegir(e.target.value)} autoFocus>
              <option value="">Elegí una encomienda</option>
              {encomiendas.map((e) => (
                <option key={e.id} value={e.id}>
                  #{e.id} · {nombre(e.emisor_nombre, e.emisor_apellido)} · {e.origen_localidad ?? e.origen} → {e.destino_localidad ?? e.destino} · {codigoViaje(e.viaje_id)}
                </option>
              ))}
            </select><Icon nombre="down" />
          </Campo>

          {seleccion && (
            <div className="viaje-detalle" style={{ margin: '4px 0 12px' }}>
              <Fila etiqueta="Remitente">{nombre(seleccion.emisor_nombre, seleccion.emisor_apellido)}</Fila>
              <Fila etiqueta="Destinatario">{nombre(seleccion.receptor_nombre, seleccion.receptor_apellido)}</Fila>
              <Fila etiqueta="Recorrido">{`${seleccion.origen_localidad ?? seleccion.origen} → ${seleccion.destino_localidad ?? seleccion.destino}`}</Fila>
              <Fila etiqueta="Viaje">{`${codigoViaje(seleccion.viaje_id)} · ${seleccion.origen} → ${seleccion.destino} · ${formatoFechaISO(seleccion.viaje_fecha)}`}</Fila>
              <Fila etiqueta="Estado del envío">{estadoEnvio(seleccion)}</Fila>
              <Fila etiqueta="Pago informado por el cliente">
                {seleccion.forma_pago ? `${FORMAS[seleccion.forma_pago]}${Number(seleccion.monto) > 0 ? ` · ${formatoMoneda(seleccion.monto)}` : ' · monto a convenir'}` : 'Sin informar'}
              </Fila>
              <Fila etiqueta="Estado de pago">Pendiente</Fila>
            </div>
          )}

          <div className="grilla-2">
            <Campo label="Monto (ARS)" requerido error={errores.monto}>
              <input type="number" min="0.01" step="0.01" inputMode="decimal" value={form.monto} onChange={(e) => cambiar('monto', e.target.value)} />
            </Campo>
            <Campo label="Fecha del cobro" requerido icono="calendar" error={errores.fecha}>
              <input type="date" value={form.fecha} max={hoyEnCordoba()} onChange={(e) => cambiar('fecha', e.target.value)} />
            </Campo>
          </div>
          <Campo label="Método de pago" requerido error={errores.forma_pago}>
            <select value={form.forma_pago} onChange={(e) => cambiar('forma_pago', e.target.value)}>
              <option value="">Elegí una opción</option><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option>
            </select><Icon nombre="down" />
          </Campo>
          <div className="modal-acciones">
            <button type="button" className="btn" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primario">Continuar</button>
          </div>
        </form>
      )}

      {seleccion && paso === 'resumen' && (
        <>
          <p>Revisá los datos antes de confirmar el cobro.</p>
          <div className="viaje-detalle" style={{ marginTop: 12 }}>
            <Fila etiqueta="Encomienda">{`#${seleccion.id} · ${nombre(seleccion.emisor_nombre, seleccion.emisor_apellido)}`}</Fila>
            <Fila etiqueta="Recorrido">{`${seleccion.origen_localidad ?? seleccion.origen} → ${seleccion.destino_localidad ?? seleccion.destino}`}</Fila>
            <Fila etiqueta="Viaje">{codigoViaje(seleccion.viaje_id)}</Fila>
            <Fila etiqueta="Monto">{formatoMoneda(String(form.monto).trim())}</Fila>
            <Fila etiqueta="Fecha">{formatoFechaISO(form.fecha)}</Fila>
            <Fila etiqueta="Método de pago">{FORMAS[form.forma_pago]}</Fila>
          </div>
          <div className="modal-acciones">
            <button type="button" className="btn" onClick={() => setPaso('datos')} disabled={guardando}>Volver</button>
            <button type="button" className="btn btn-primario" onClick={confirmar} disabled={guardando}>
              <Icon nombre="checkcircle" tamano={16} /> {guardando ? 'Registrando...' : 'Confirmar cobro'}
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}
