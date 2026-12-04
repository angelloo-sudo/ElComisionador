// US35 / US37 / US38 / US39: ingresos automaticos (pasajero en destino, encomienda entregada), detalle, modificacion y anulacion.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, afterEach, describe, it } from 'node:test'
import request from 'supertest'
import { app } from '../src/app.js'
import { pool, query } from '../src/config/db.js'
import { hoyEnCordoba } from '../src/services/estado-viaje.js'

const api = request(app)
const prefix = `qa-ing-${randomUUID()}-`
const password = 'ClaveSegura-2026!'
const emails = new Set()
let seq = 0
let contacto = (Date.now() + 13) % 10000000

function datosContacto() {
  contacto += 1
  return { dni: String(10000000 + (contacto % 89999999)), telefono: `351${String(1000000 + (contacto % 8999999))}` }
}
async function registrar(rol) {
  const email = `${prefix}${rol}-${++seq}@example.test`
  emails.add(email)
  const ruta = rol === 'comisionista' ? 'register-comisionista' : 'register'
  const r = await api.post(`/api/auth/${ruta}`).send({ nombre: 'Test', apellido: 'Prueba', email, password, confirmarPassword: password, ...datosContacto() })
  assert.equal(r.status, 201, JSON.stringify(r.body))
  await query('UPDATE usuarios SET email_verificado = true WHERE email = $1', [email])
  const login = await api.post('/api/auth/login').send({ email, password })
  assert.equal(login.status, 200, JSON.stringify(login.body))
  if (rol === 'comisionista') {
    await query(
      `INSERT INTO verificaciones_identidad (usuario_id, estado, consentimiento_en, resuelta_en, resuelta_por)
       VALUES ($1, 'APROBADA_MANUALMENTE', NOW(), NOW(), $1)`,
      [login.body.usuario.id],
    )
  }
  return login.body
}
const auth = (u) => ({ Authorization: `Bearer ${u.token}` })

async function viaje(usuarioId) {
  const { rows } = await query(
    `INSERT INTO viajes (usuario_id, origen, destino, fecha, hora_salida, hora_llegada, cupo_total, estado)
     VALUES ($1, 'Córdoba', 'Villa María', $2, '08:00', '10:00', 4, 'programado') RETURNING id`, [usuarioId, hoyEnCordoba()])
  return rows[0].id
}
async function solicitud(viajeId, cliUsuarioId, { tipo, monto = 1500 }) {
  const { rows: c } = await query('SELECT id FROM clientes WHERE usuario_id = $1', [cliUsuarioId])
  const { rows } = await query(
    `INSERT INTO solicitudes_viaje (viaje_id, cliente_id, tipo, estado, origen_calle, origen_altura, destino_calle, destino_altura,
       cantidad_pasajeros, nombre, apellido, emisor_nombre, emisor_apellido, monto, forma_pago, origen_localidad, destino_localidad)
     VALUES ($1, $2, $3, 'aceptada', 'Calle', '1', 'Calle', '2', $4, 'Ana', 'Perez', 'Luis', 'Gomez', $5, 'transferencia', 'Córdoba', 'Villa María') RETURNING id`,
    [viajeId, c[0].id, tipo, tipo === 'pasajero' ? 1 : null, monto])
  return rows[0].id
}
after(async () => { await pool.end() })

describe('Ingresos', () => {
  afterEach(async () => {
    await query('DELETE FROM usuarios WHERE email = ANY($1::text[])', [Array.from(emails)])
    emails.clear()
  })

  it('registra el ingreso solo cuando el pasajero llega a destino (y una sola vez)', async () => {
    const com = await registrar('comisionista'); const cli = await registrar('cliente')
    const v = await viaje(com.usuario.id)
    const id = await solicitud(v, cli.usuario.id, { tipo: 'pasajero' })

    await api.patch(`/api/viajes/${v}/iniciar`).set(auth(com)).send({})
    assert.equal((await api.patch(`/api/solicitudes/${id}/pasajero`).set(auth(com)).send({ estado: 'a_bordo' })).body.ingreso, null)
    assert.equal((await api.get('/api/finanzas/ingresos').set(auth(com))).body.ingresos.length, 0)

    const llegada = await api.patch(`/api/solicitudes/${id}/pasajero`).set(auth(com)).send({ estado: 'en_destino' })
    assert.equal(llegada.status, 200, JSON.stringify(llegada.body))
    assert.equal(llegada.body.ingreso.monto, '1500.00')

    const lista = await api.get('/api/finanzas/ingresos').set(auth(com))
    assert.equal(lista.body.ingresos.length, 1)
    assert.equal(lista.body.resumen.total, '1500.00')
    assert.equal(lista.body.ingresos[0].forma_pago, 'transferencia')
    assert.equal(lista.body.ingresos[0].tipo_servicio, 'pasajero')
  })

  it('lista desde el detalle solo las encomiendas aceptadas del viaje propio', async () => {
    const com = await registrar('comisionista'); const otro = await registrar('comisionista'); const cli = await registrar('cliente')
    const v = await viaje(com.usuario.id)
    const otroViaje = await viaje(otro.usuario.id)
    const propia = await solicitud(v, cli.usuario.id, { tipo: 'encomienda' })
    await solicitud(otroViaje, cli.usuario.id, { tipo: 'encomienda' })
    await query('UPDATE solicitudes_viaje SET retirada_en = NOW() WHERE id = $1', [propia])

    const lista = await api.get(`/api/viajes/${v}/encomiendas`).set(auth(com))
    assert.equal(lista.status, 200, JSON.stringify(lista.body))
    assert.equal(lista.body.encomiendas.length, 1)
    assert.equal(lista.body.encomiendas[0].id, propia)
    assert.ok(lista.body.encomiendas[0].retirada_en)
    assert.equal((await api.get(`/api/viajes/${v}/encomiendas`).set(auth(otro))).status, 404)
    assert.equal((await api.get('/api/viajes/invalido/encomiendas').set(auth(com))).status, 400)
  })

  it('registra el ingreso de la encomienda al entregarla, nunca al retirarla', async () => {
    const com = await registrar('comisionista'); const cli = await registrar('cliente')
    const v = await viaje(com.usuario.id)
    const a = await solicitud(v, cli.usuario.id, { tipo: 'encomienda', monto: 800 })
    const b = await solicitud(v, cli.usuario.id, { tipo: 'encomienda', monto: null })
    await api.patch(`/api/viajes/${v}/iniciar`).set(auth(com)).send({})

    const ra = await api.patch(`/api/solicitudes/${a}/retirar`).set(auth(com)).send({})
    assert.equal(ra.status, 200, JSON.stringify(ra.body))
    assert.equal(ra.body.ingreso, null)
    assert.equal((await api.get('/api/finanzas/ingresos').set(auth(com))).body.ingresos.length, 0)
    const rb = await api.patch(`/api/solicitudes/${b}/retirar`).set(auth(com)).send({})
    assert.equal(rb.status, 200)
    assert.equal(rb.body.ingreso, null)

    const entrega = await api.patch(`/api/solicitudes/${a}/entregar`).set(auth(com)).send({})
    assert.equal(entrega.status, 200, JSON.stringify(entrega.body))
    assert.equal(entrega.body.ingreso.monto, '800.00')
    const sinMonto = await api.patch(`/api/solicitudes/${b}/entregar`).set(auth(com)).send({})
    assert.equal(sinMonto.status, 200, JSON.stringify(sinMonto.body))
    assert.equal(sinMonto.body.ingreso, null)

    const det = await api.get(`/api/finanzas/ingresos/${entrega.body.ingreso.id}`).set(auth(com))
    assert.equal(det.status, 200)
    assert.equal(det.body.tipo_servicio, 'encomienda')
    assert.equal(det.body.cliente, 'Luis Gomez')
    assert.equal(det.body.viaje_id, v)
  })

  it('filtra por fechas, forma de pago y concepto, ordena cronológicamente y suma los resultados vigentes', async () => {
    const com = await registrar('comisionista'); const cli = await registrar('cliente')
    const v = await viaje(com.usuario.id)
    const encomienda = await solicitud(v, cli.usuario.id, { tipo: 'encomienda', monto: 800 })
    const pasajero = await solicitud(v, cli.usuario.id, { tipo: 'pasajero', monto: 1500 })
    await api.patch(`/api/viajes/${v}/iniciar`).set(auth(com)).send({})
    await api.patch(`/api/solicitudes/${encomienda}/retirar`).set(auth(com)).send({})
    const ingresoEncomienda = (await api.patch(`/api/solicitudes/${encomienda}/entregar`).set(auth(com)).send({})).body.ingreso
    await api.patch(`/api/solicitudes/${pasajero}/pasajero`).set(auth(com)).send({ estado: 'a_bordo' })
    const ingresoPasajero = (await api.patch(`/api/solicitudes/${pasajero}/pasajero`).set(auth(com)).send({ estado: 'en_destino' })).body.ingreso
    const ayer = new Date(`${hoyEnCordoba()}T12:00:00Z`)
    ayer.setUTCDate(ayer.getUTCDate() - 1)
    const fechaAyer = ayer.toISOString().slice(0, 10)
    await api.put(`/api/finanzas/ingresos/${ingresoEncomienda.id}`).set(auth(com)).send({
      monto: '800',
      fecha: fechaAyer,
      forma_pago: 'efectivo',
    })

    const lista = await api.get('/api/finanzas/ingresos').set(auth(com))
    assert.equal(lista.status, 200, JSON.stringify(lista.body))
    assert.deepEqual(lista.body.ingresos.map((i) => i.id), [ingresoPasajero.id, ingresoEncomienda.id])
    assert.equal(lista.body.resumen.cantidad, 2)
    assert.equal(lista.body.resumen.total, '2300.00')

    const filtrados = await api.get(`/api/finanzas/ingresos?desde=${hoyEnCordoba()}&hasta=${hoyEnCordoba()}&forma_pago=transferencia&tipo=pasajero`).set(auth(com))
    assert.equal(filtrados.status, 200, JSON.stringify(filtrados.body))
    assert.deepEqual(filtrados.body.ingresos.map((i) => i.id), [ingresoPasajero.id])
    assert.equal(filtrados.body.resumen.total, '1500.00')

    const sinResultados = await api.get('/api/finanzas/ingresos?forma_pago=efectivo&tipo=pasajero').set(auth(com))
    assert.equal(sinResultados.status, 200, JSON.stringify(sinResultados.body))
    assert.deepEqual(sinResultados.body.ingresos, [])
    assert.equal(sinResultados.body.resumen.total, '0.00')
  })

  it('modifica un ingreso con validaciones y recalcula el total', async () => {
    const com = await registrar('comisionista'); const cli = await registrar('cliente')
    const v = await viaje(com.usuario.id)
    const id = await solicitud(v, cli.usuario.id, { tipo: 'encomienda', monto: 800 })
    await api.patch(`/api/viajes/${v}/iniciar`).set(auth(com)).send({})
    await api.patch(`/api/solicitudes/${id}/retirar`).set(auth(com)).send({})
    const { body } = await api.patch(`/api/solicitudes/${id}/entregar`).set(auth(com)).send({})
    const url = `/api/finanzas/ingresos/${body.ingreso.id}`
    const ok = { monto: '950.50', fecha: hoyEnCordoba(), forma_pago: 'efectivo' }

    for (const malo of [{ monto: 0 }, { monto: -5 }, { monto: 'abc' }, { fecha: '2999-01-01' }, { fecha: 'x' }, { forma_pago: 'cripto' }]) {
      assert.equal((await api.put(url).set(auth(com)).send({ ...ok, ...malo })).status, 400)
    }
    const r = await api.put(url).set(auth(com)).send(ok)
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.equal(r.body.monto, '950.50')
    assert.equal(r.body.forma_pago, 'efectivo')
    assert.equal((await api.get('/api/finanzas/ingresos').set(auth(com))).body.resumen.total, '950.50')
  })

  it('US34: registra a mano el cobro de una encomienda, una sola vez, y la entrega no lo duplica', async () => {
    const com = await registrar('comisionista'); const otro = await registrar('comisionista'); const cli = await registrar('cliente')
    const v = await viaje(com.usuario.id)
    const id = await solicitud(v, cli.usuario.id, { tipo: 'encomienda', monto: 800 })
    const url = '/api/finanzas/ingresos/encomienda'
    const ok = { solicitud_id: id, monto: '750', fecha: hoyEnCordoba(), forma_pago: 'efectivo' }

    const pendientes = await api.get('/api/finanzas/ingresos/encomiendas-pendientes').set(auth(com))
    assert.equal(pendientes.status, 200, JSON.stringify(pendientes.body))
    assert.deepEqual(pendientes.body.encomiendas.map((e) => e.id), [id])
    assert.equal(pendientes.body.encomiendas[0].forma_pago, 'transferencia')
    assert.equal((await api.get('/api/finanzas/ingresos/encomiendas-pendientes').set(auth(otro))).body.encomiendas.length, 0)

    for (const malo of [{ monto: 0 }, { monto: -5 }, { monto: 'abc' }, { monto: '' }, { fecha: '2999-01-01' }, { fecha: '' }, { forma_pago: 'cripto' }, { solicitud_id: 'x' }]) {
      assert.equal((await api.post(url).set(auth(com)).send({ ...ok, ...malo })).status, 400, JSON.stringify(malo))
    }
    assert.equal((await api.post(url).set(auth(otro)).send(ok)).status, 404)
    assert.equal((await api.post(url).set(auth(cli)).send(ok)).status, 403)

    const r = await api.post(url).set(auth(com)).send(ok)
    assert.equal(r.status, 201, JSON.stringify(r.body))
    assert.equal(r.body.ingreso.monto, '750.00')
    assert.equal(r.body.ingreso.forma_pago, 'efectivo')
    assert.equal(r.body.ingreso.tipo_servicio, 'encomienda')
    assert.equal(r.body.ingreso.solicitud_id, id)
    assert.equal(r.body.ingreso.viaje_id, v)
    assert.equal((await api.post(url).set(auth(com)).send(ok)).status, 409)

    // Ya no figura como pendiente y en el viaje se ve como pagada.
    assert.equal((await api.get('/api/finanzas/ingresos/encomiendas-pendientes').set(auth(com))).body.encomiendas.length, 0)
    assert.equal((await api.get(`/api/viajes/${v}/encomiendas`).set(auth(com))).body.encomiendas[0].estado_pago, 'pagado')
    assert.equal((await api.get('/api/finanzas/ingresos').set(auth(com))).body.resumen.total, '750.00')

    // Al entregarla no se genera un segundo cobro.
    await api.patch(`/api/viajes/${v}/iniciar`).set(auth(com)).send({})
    await api.patch(`/api/solicitudes/${id}/retirar`).set(auth(com)).send({})
    const entrega = await api.patch(`/api/solicitudes/${id}/entregar`).set(auth(com)).send({})
    assert.equal(entrega.status, 200, JSON.stringify(entrega.body))
    assert.equal(entrega.body.ingreso, null)
    const lista = await api.get('/api/finanzas/ingresos').set(auth(com))
    assert.equal(lista.body.ingresos.length, 1)
    assert.equal(lista.body.resumen.total, '750.00')

    // Si se anula el cobro, la encomienda vuelve a quedar pendiente de pago.
    await api.patch(`/api/finanzas/ingresos/${r.body.ingreso.id}/anular`).set(auth(com)).send({})
    assert.deepEqual((await api.get('/api/finanzas/ingresos/encomiendas-pendientes').set(auth(com))).body.encomiendas.map((e) => e.id), [id])
  })

  it('anula un ingreso: deja de sumar, no se modifica y es privado de cada comisionista', async () => {
    const com = await registrar('comisionista'); const otro = await registrar('comisionista'); const cli = await registrar('cliente')
    const v = await viaje(com.usuario.id)
    const id = await solicitud(v, cli.usuario.id, { tipo: 'encomienda', monto: 800 })
    await api.patch(`/api/viajes/${v}/iniciar`).set(auth(com)).send({})
    await api.patch(`/api/solicitudes/${id}/retirar`).set(auth(com)).send({})
    const ing = (await api.patch(`/api/solicitudes/${id}/entregar`).set(auth(com)).send({})).body.ingreso
    const url = `/api/finanzas/ingresos/${ing.id}`

    assert.equal((await api.patch(`${url}/anular`).set(auth(otro)).send({})).status, 404)
    assert.equal((await api.get(url).set(auth(otro))).status, 404)
    const r = await api.patch(`${url}/anular`).set(auth(com)).send({ motivo: 'Cargado por error' })
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.equal(r.body.estado, 'anulado')
    assert.equal((await api.patch(`${url}/anular`).set(auth(com)).send({})).status, 409)
    assert.equal((await api.put(url).set(auth(com)).send({ monto: 5, fecha: hoyEnCordoba(), forma_pago: 'efectivo' })).status, 409)

    const activos = await api.get('/api/finanzas/ingresos').set(auth(com))
    assert.equal(activos.body.ingresos.length, 0)
    assert.equal(activos.body.resumen.total, '0.00')
    const todos = await api.get('/api/finanzas/ingresos?estado=todos').set(auth(com))
    assert.equal(todos.body.ingresos.length, 1)
    assert.equal(todos.body.resumen.total, '0.00')
    assert.equal((await api.get('/api/finanzas/ingresos').set(auth(cli))).status, 403)
  })
})
