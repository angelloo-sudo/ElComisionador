import 'dotenv/config'
import bcrypt from 'bcryptjs'
import pg from 'pg'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { app } from '../src/app.js'
import { pool as appPool } from '../src/config/db.js'
import { crearDatosSnapshotRentabilidad } from '../src/services/reportes-rentabilidad.service.js'

const { Pool } = pg
const TAG = 'DEMO-SEISMES-2026'
const COMISIONISTA_EMAIL = 'matiasjofree66@hotmail.com'

const CLIENTES = [
  ['Marta', 'Perez', 'marta.perez@demo.example', '3801111001', '27011110001'],
  ['Juan', 'Rodriguez', 'juan.rodriguez@demo.example', '3801111002', '27011110002'],
  ['Carolina', 'Gomez', 'carolina.gomez@demo.example', '3801111003', '27011110003'],
  ['Lucas', 'Fernandez', 'lucas.fernandez@demo.example', '3801111004', '27011110004'],
  ['Sofia', 'Martinez', 'sofia.martinez@demo.example', '3801111005', '27011110005'],
  ['Nicolas', 'Lopez', 'nicolas.lopez@demo.example', '3801111006', '27011110006'],
  ['Valentina', 'Romero', 'valentina.romero@demo.example', '3801111007', '27011110007'],
  ['Martin', 'Gonzalez', 'martin.gonzalez@demo.example', '3801111008', '27011110008'],
  ['Camila', 'Torres', 'camila.torres@demo.example', '3801111009', '27011110009'],
  ['Federico', 'Sanchez', 'federico.sanchez@demo.example', '3801111010', '27011110010'],
]

const CONTENIDOS = [
  ['electronica', 'Accesorios y cables electronicos'],
  ['ropa', 'Ropa y prendas personales'],
  ['alimentos', 'Productos alimenticios empaquetados'],
  ['libros', 'Libros y productos de libreria'],
  ['hogar', 'Articulos personales para el hogar'],
  ['documentacion', 'Documentacion y sobres'],
  ['juguetes', 'Juguetes pequenos'],
  ['otro', 'Paquete pequeno y herramientas'],
]

function exigirEntornoLocal() {
  if (process.env.DATABASE_URL || process.env.DB_NAME !== 'comitrack' || !['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST)) {
    throw new Error('Se detuvo: use solo comitrack en localhost sin DATABASE_URL')
  }
}

function isoFecha(fecha) {
  return fecha.toISOString().slice(0, 10)
}

function sumarDias(fecha, dias) {
  const salida = new Date(`${fecha}T12:00:00Z`)
  salida.setUTCDate(salida.getUTCDate() + dias)
  return isoFecha(salida)
}

function lunesAnterior(fecha) {
  const salida = new Date(`${fecha}T12:00:00Z`)
  const dia = salida.getUTCDay()
  salida.setUTCDate(salida.getUTCDate() - ((dia + 6) % 7))
  return isoFecha(salida)
}

function calcularViajes(hoy) {
  const inicio = lunesAnterior(sumarDias(hoy, -126))
  const pasados = []
  for (let dia = new Date(`${inicio}T12:00:00Z`), semanas = 0; semanas < 18; dia.setUTCDate(dia.getUTCDate() + 1)) {
    const dow = dia.getUTCDay()
    if (dow === 1) semanas += 1
    if (dow >= 1 && dow <= 5) {
      const fecha = isoFecha(dia)
      if (fecha <= hoy) pasados.push(fecha)
    }
  }

  const primerosPasados = pasados.slice(0, 81)
  let index = 0
  const viajes = []
  for (const fecha of primerosPasados) {
    const dow = new Date(`${fecha}T12:00:00Z`).getUTCDay()
    const ruta = dow === 2 || dow === 4
      ? ['Vicuña Mackenna', 'Laboulaye', 'Levalle']
      : ['Vicuña Mackenna', 'Córdoba', 'Río Cuarto']
    let estado = 'finalizado'
    if (index === primerosPasados.length - 1 && fecha === hoy) estado = 'en_curso'
    if ([7, 22, 38, 54].includes(index)) estado = 'cancelado'
    if (estado === 'en_curso') {
      // Una sola operación en curso es compatible con la regla del backend.
    }
    viajes.push({
      indice: index,
      serie: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      fecha,
      origen: ruta[0],
      destino: ruta[1],
      parada: ruta[2],
      estado,
    })
    index += 1
  }

  const futuros = []
  for (let offset = 0; futuros.length < 9; offset += 1) {
    const fecha = sumarDias(hoy, offset)
    const dow = new Date(`${fecha}T12:00:00Z`).getUTCDay()
    if (dow >= 1 && dow <= 5) {
      const ruta = dow === 2 || dow === 4
        ? ['Vicuña Mackenna', 'Laboulaye', 'Levalle']
        : ['Vicuña Mackenna', 'Córdoba', 'Río Cuarto']
      futuros.push({
        indice: index,
        serie: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
        fecha,
        origen: ruta[0],
        destino: ruta[1],
        parada: ruta[2],
        estado: 'programado',
      })
      index += 1
    }
  }
  return [...viajes, ...futuros]
}

async function exigirEstructura(db) {
  const tablas = [
    'usuarios', 'clientes', 'comisionistas', 'viajes', 'paradas_viaje',
    'solicitudes_viaje', 'historial_solicitudes_encomienda', 'ingresos',
    'tipos_gasto', 'gastos', 'reportes_rentabilidad',
  ]
  const { rows } = await db.query(
    'SELECT table_name FROM information_schema.tables WHERE table_schema=$1 AND table_name=ANY($2::text[])',
    ['public', tablas],
  )
  const existentes = new Set(rows.map((fila) => fila.table_name))
  const faltantes = tablas.filter((tabla) => !existentes.has(tabla))
  if (faltantes.length) throw new Error(`Faltan tablas: ${faltantes.join(', ')}`)
}

function diaSemana(fecha) {
  return new Date(`${fecha}T12:00:00Z`).getUTCDay()
}

async function main() {
  exigirEntornoLocal()
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  })
  const db = await pool.connect()
  let etapa = 'preflight'
  try {
    await db.query('BEGIN')
    await db.query('SELECT pg_advisory_xact_lock(746211506)')

    await exigirEstructura(db)
    const { rows: [hoyFila] } = await db.query("SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Cordoba')::date::text AS hoy")
    const hoy = hoyFila.hoy
    const viajesDemo = calcularViajes(hoy)

    const { rows: [comisionista] } = await db.query(
      `SELECT u.id,u.email,u.rol,u.activo,m.id AS comisionista_id,m.precio_km
       FROM usuarios u JOIN comisionistas m ON m.usuario_id=u.id
       WHERE u.email=$1`,
      [COMISIONISTA_EMAIL],
    )
    if (!comisionista) throw new Error(`La cuenta ${COMISIONISTA_EMAIL} no existe o no tiene ficha de comisionista`)
    if (!comisionista.activo || comisionista.rol !== 'comisionista') throw new Error('La cuenta comisionista no está activa con el rol correcto')

    if (process.argv.includes('--inspect')) {
      const { rows: [cuenta] } = await db.query(
        `SELECT count(*) FILTER (WHERE v.serie_id=ANY($1::uuid[]))::int AS viajes_demo,
                count(*) FILTER (WHERE v.serie_id IS NOT NULL)::int AS viajes_totales
         FROM viajes v WHERE v.usuario_id=$2`,
        [viajesDemo.map((viaje) => viaje.serie), comisionista.id],
      )
      await db.query('ROLLBACK')
      console.log(JSON.stringify({ target: process.env.DB_NAME, hoy, comisionista: { email: comisionista.email, activo: comisionista.activo, rol: comisionista.rol }, recorridosPlanificados: viajesDemo.length, viajesDemoYaPresentes: cuenta.viajes_demo, noWrites: true }, null, 2))
      return
    }
    if (!process.argv.includes('--apply') && !process.argv.includes('--verify')) {
      throw new Error('Usá --inspect, --apply o --verify')
    }

    if (process.argv.includes('--verify')) {
      const marcadores = [
        `${TAG}-ENV-%`,
        `${TAG}-PAX-%`,
        `${TAG}-ING-%`,
        `${TAG}-GAS-%`,
      ]
      const { rows: [resumen] } = await db.query(
        `SELECT
           (SELECT count(*)::int FROM viajes v WHERE v.usuario_id=$1 AND v.serie_id=ANY($2::uuid[])) AS viajes,
           (SELECT count(*)::int FROM solicitudes_viaje s JOIN viajes v ON v.id=s.viaje_id WHERE v.usuario_id=$1 AND s.tipo='encomienda' AND s.contenido_descripcion LIKE $3) AS encomiendas,
           (SELECT count(*)::int FROM solicitudes_viaje s JOIN viajes v ON v.id=s.viaje_id WHERE v.usuario_id=$1 AND s.tipo='pasajero' AND s.origen_descripcion LIKE $4) AS pasajeros,
           (SELECT count(*)::int FROM ingresos i WHERE i.usuario_id=$1 AND i.concepto LIKE $5) AS ingresos,
           (SELECT count(*)::int FROM gastos g WHERE g.usuario_id=$1 AND g.descripcion LIKE $6) AS gastos,
           (SELECT count(*)::int FROM reportes_rentabilidad r WHERE r.usuario_id=$1 AND r.datos_snapshot->>'demo_code' LIKE $7) AS reportes`,
        [comisionista.id, viajesDemo.map((viaje) => viaje.serie), marcadores[0], marcadores[1], marcadores[2], marcadores[3], `${TAG}-%`],
      )
      const { rows: [rutas] } = await db.query(
        `SELECT count(*) FILTER (WHERE NOT ((v.origen='Vicuña Mackenna' AND v.destino='Córdoba') OR (v.origen='Vicuña Mackenna' AND v.destino='Laboulaye')))::int AS rutas_incorrectas,
                count(*) FILTER (WHERE v.destino='Laboulaye' AND extract(dow from v.fecha) NOT IN (2,4))::int AS laboulaye_dia_incorrecto,
                count(*) FILTER (WHERE v.destino='Córdoba' AND extract(dow from v.fecha) NOT IN (1,3,5))::int AS cordoba_dia_incorrecto
         FROM viajes v WHERE v.usuario_id=$1 AND v.serie_id=ANY($2::uuid[])`,
        [comisionista.id, viajesDemo.map((viaje) => viaje.serie)],
      )
      const { rows: [huérfanos] } = await db.query(
        `SELECT
           (SELECT count(*)::int
            FROM solicitudes_viaje s JOIN viajes v ON v.id=s.viaje_id
            LEFT JOIN clientes c ON c.id=s.cliente_id
            WHERE (s.contenido_descripcion LIKE $2 OR s.origen_descripcion LIKE $3)
              AND (v.usuario_id<>$1 OR c.id IS NULL)) AS solicitudes,
           (SELECT count(*)::int
            FROM ingresos i LEFT JOIN viajes v ON v.id=i.viaje_id
            WHERE i.concepto LIKE $4
              AND (i.usuario_id<>$1 OR (i.viaje_id IS NOT NULL AND v.usuario_id<>$1))) AS ingresos,
           (SELECT count(*)::int
            FROM gastos g LEFT JOIN viajes v ON v.id=g.viaje_id
            WHERE g.descripcion LIKE $5
              AND (g.usuario_id<>$1 OR (g.viaje_id IS NOT NULL AND v.usuario_id<>$1))) AS gastos`,
        [comisionista.id, `${TAG}-ENV-%`, `${TAG}-PAX-%`, `${TAG}-ING-%`, `${TAG}-GAS-%`],
      )
      await db.query('ROLLBACK')
      const fallos = []
      if (resumen.viajes !== 90) fallos.push(`Se esperaban 90 viajes, hay ${resumen.viajes}`)
      if (rutas.rutas_incorrectas || rutas.laboulaye_dia_incorrecto || rutas.cordoba_dia_incorrecto) fallos.push('Hay rutas o días incorrectos')
      if (Number(huérfanos.solicitudes) || Number(huérfanos.ingresos) || Number(huérfanos.gastos)) fallos.push('Hay relaciones huérfanas')
      try {
        const token = jwt.sign({ id: comisionista.id, email: comisionista.email, rol: comisionista.rol }, process.env.JWT_SECRET, { expiresIn: '5m' })
        const viajesApi = await request(app).get('/api/viajes').set('Authorization', `Bearer ${token}`)
        const finanzasApi = await request(app).get('/api/finanzas/gastos').set('Authorization', `Bearer ${token}`)
        if (viajesApi.status !== 200 || finanzasApi.status !== 200) fallos.push('Falló la recuperación por API')
      } finally {
        await appPool.end()
      }
      console.log(JSON.stringify({ hoy, resumen, rutas, huérfanos, verificacion: fallos.length ? 'fallida' : 'correcta', fallos, noWrites: true }, null, 2))
      if (fallos.length) process.exitCode = 1
      return
    }

    etapa = 'clientes'
    const passwordHash = await bcrypt.hash('DemoComitrack2026!', 10)
    const clientes = []
    for (const [nombre, apellido, email, telefono, dni] of CLIENTES) {
      await db.query(
        `INSERT INTO usuarios(nombre,apellido,email,dni,password_hash,rol,activo,email_verificado)
         VALUES($1,$2,$3,$4,$5,'cliente',true,true)
         ON CONFLICT(email) DO NOTHING`,
        [nombre, apellido, email, dni, passwordHash],
      )
      const { rows: [usuario] } = await db.query(
        'SELECT id,email,rol,activo FROM usuarios WHERE email=$1',
        [email],
      )
      if (!usuario || usuario.rol !== 'cliente' || !usuario.activo) throw new Error(`Cliente demo inválido: ${email}`)
      await db.query(
        'INSERT INTO clientes(usuario_id,dni,telefono) VALUES($1,$2,$3) ON CONFLICT(usuario_id) DO NOTHING',
        [usuario.id, dni, telefono],
      )
      const { rows: [cliente] } = await db.query('SELECT id,usuario_id,dni,telefono FROM clientes WHERE usuario_id=$1', [usuario.id])
      clientes.push({ ...cliente, nombre, apellido })
    }

    etapa = 'tipos de gasto'
    const tipos = {}
    for (const [nombre, categoria] of [['Combustible DEMO-SEISMES', 'combustible'], ['Peajes DEMO-SEISMES', 'peaje'], ['Mantenimiento DEMO-SEISMES', 'mantenimiento']]) {
      await db.query(
        `INSERT INTO tipos_gasto(usuario_id,nombre,descripcion)
         VALUES($1,$2,$3)
         ON CONFLICT(usuario_id,lower(nombre)) DO NOTHING`,
        [comisionista.id, nombre, 'Tipo de gasto ficticio para demostración'],
      )
      const { rows: [tipo] } = await db.query('SELECT id FROM tipos_gasto WHERE usuario_id=$1 AND lower(nombre)=lower($2)', [comisionista.id, nombre])
      tipos[categoria] = tipo.id
    }

    etapa = 'viajes y paradas'
    const idsViajes = new Map()
    for (const viaje of viajesDemo) {
      let encontrado
      const { rows } = await db.query(
        'SELECT id,usuario_id,origen,destino,fecha::text AS fecha,estado FROM viajes WHERE serie_id=$1',
        [viaje.serie],
      )
      if (rows.length > 1) throw new Error(`Serie demo duplicada: ${viaje.serie}`)
      if (!rows.length) {
        const salida = viaje.destino === 'Córdoba' ? '07:30' : '08:00'
        const llegada = viaje.destino === 'Córdoba' ? '12:30' : '12:00'
        const km = viaje.destino === 'Córdoba' ? 250 : 170
        const iniciado = viaje.estado === 'en_curso' ? `${viaje.fecha}T07:30:00-03:00` : (viaje.estado === 'finalizado' ? `${viaje.fecha}T07:30:00-03:00` : null)
        const finalizado = viaje.estado === 'finalizado' ? `${viaje.fecha}T12:30:00-03:00` : null
        const insertado = await db.query(
          `INSERT INTO viajes(usuario_id,origen,destino,fecha,hora_salida,hora_llegada,
                              distancia_km,duracion_min,serie_id,repeticion_dias,cupo_total,estado,iniciado_en,finalizado_en)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,NULL,4,$10,$11::timestamptz,$12::timestamptz)
           RETURNING id`,
          [comisionista.id, viaje.origen, viaje.destino, viaje.fecha, salida, llegada, km, 300, viaje.serie, viaje.estado, iniciado, finalizado],
        )
        encontrado = insertado.rows[0].id
      } else {
        const existente = rows[0]
        if (Number(existente.usuario_id) !== comisionista.id || existente.origen !== viaje.origen || existente.destino !== viaje.destino || existente.fecha !== viaje.fecha || existente.estado !== viaje.estado) {
          throw new Error(`La serie ${viaje.serie} existe con datos incompatibles`)
        }
        encontrado = existente.id
      }
      idsViajes.set(viaje.indice, encontrado)
      const { rows: paradas } = await db.query('SELECT orden,localidad,hora_estimada::text FROM paradas_viaje WHERE viaje_id=$1 ORDER BY orden', [encontrado])
      if (!paradas.length) {
        await db.query(
          'INSERT INTO paradas_viaje(viaje_id,orden,localidad,hora_estimada) VALUES($1,1,$2,$3)',
          [encontrado, viaje.parada, viaje.destino === 'Córdoba' ? '09:30' : '09:15'],
        )
      } else if (paradas.length !== 1 || paradas[0].localidad !== viaje.parada) {
        throw new Error(`Paradas incompatibles en viaje demo ${viaje.serie}`)
      }
    }

    etapa = 'encomiendas y pasajeros'
    let cantidadPaquetes = 0
    let cantidadPasajeros = 0
    for (const viaje of viajesDemo) {
      const viajeId = idsViajes.get(viaje.indice)
      const cantidad = viaje.estado === 'finalizado' ? 7 : viaje.estado === 'en_curso' ? 3 : viaje.estado === 'programado' ? 2 : 0
      for (let i = 0; i < cantidad; i += 1) {
        const marker = `${TAG}-ENV-${String(viaje.indice + 1).padStart(3, '0')}-${String(i + 1).padStart(2, '0')}`
        const cliente = clientes[(viaje.indice + i) % clientes.length]
        const receptor = clientes[(viaje.indice + i + 3) % clientes.length]
        const [tipo, descripcion] = CONTENIDOS[(viaje.indice + i) % CONTENIDOS.length]
        let { rows } = await db.query(
          'SELECT id,viaje_id,estado FROM solicitudes_viaje WHERE contenido_descripcion=$1',
          [marker],
        )
        if (rows.length > 1) throw new Error(`Marcador duplicado ${marker}`)
        if (!rows.length) {
          const monto = 8000 + ((viaje.indice * 500 + i * 700) % 7000)
          const pendiente = viaje.estado === 'programado'
          const insertada = await db.query(
            `INSERT INTO solicitudes_viaje(
              viaje_id,cliente_id,tipo,estado,origen_calle,origen_altura,origen_codigo_postal,
              destino_calle,destino_altura,destino_codigo_postal,nombre,apellido,dni,telefono,
              forma_pago,peso_kg,ancho_cm,largo_cm,profundidad_cm,emisor_nombre,emisor_apellido,
              emisor_telefono,receptor_nombre,receptor_apellido,receptor_telefono,fragil,
              tipo_contenido,contenido_descripcion,origen_localidad,destino_localidad,
              distancia_km,precio_km,monto,resuelto_en
            ) VALUES(
              $1,$2,'encomienda',$3::varchar,'San Martín',$4,'X5800','Belgrano',$5,'X5900',
              $6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,
              CASE WHEN $29 THEN $30::timestamp ELSE NULL END
            ) RETURNING id`,
            [
              viajeId, cliente.id, pendiente ? 'pendiente' : 'aceptada',
              String(100 + i), String(200 + i), cliente.nombre, cliente.apellido, cliente.dni,
              cliente.telefono, i % 2 === 0 ? 'efectivo' : 'transferencia',
              1 + (i % 5) * 0.5, 20 + i, 15 + i, 5 + i,
              cliente.nombre, cliente.apellido, cliente.telefono,
              receptor.nombre, receptor.apellido, receptor.telefono,
              i % 4 === 0, tipo, marker, viaje.origen, viaje.destino,
              viaje.destino === 'Córdoba' ? 250 : 170, comisionista.precio_km ?? 100,
              monto, !pendiente, `${viaje.fecha}T08:00:00-03:00`,
            ],
          )
          if (!pendiente) {
            if (viaje.estado === 'finalizado') {
              await db.query(
                `UPDATE solicitudes_viaje
                 SET retirada_en=$2::timestamp, entregada_en=$3::timestamp
                 WHERE id=$1`,
                [insertada.rows[0].id, `${viaje.fecha}T09:30:00-03:00`, `${viaje.fecha}T12:00:00-03:00`],
              )
            } else if (viaje.estado === 'en_curso') {
              await db.query(
                'UPDATE solicitudes_viaje SET retirada_en=$2::timestamp WHERE id=$1',
                [insertada.rows[0].id, `${viaje.fecha}T09:30:00-03:00`],
              )
            }
          }
          rows = insertada.rows
        } else if (Number(rows[0].viaje_id) !== viajeId) {
          throw new Error(`La encomienda ${marker} existe en otro viaje`)
        }
        cantidadPaquetes += 1
      }

      if (viaje.estado === 'programado' || viaje.estado === 'finalizado' || viaje.estado === 'en_curso') {
        if (viaje.indice % 3 !== 1 || viaje.estado === 'programado') {
          const marker = `${TAG}-PAX-${String(viaje.indice + 1).padStart(3, '0')}`
          let pasajeros = await db.query('SELECT id,viaje_id,estado FROM solicitudes_viaje WHERE origen_descripcion=$1', [marker])
          if (pasajeros.rows.length > 1) throw new Error(`Marcador duplicado ${marker}`)
          if (!pasajeros.rows.length) {
            const cliente = clientes[(viaje.indice + 2) % clientes.length]
            const monto = 12000 + (viaje.indice % 5) * 2500
            const estado = viaje.estado === 'programado' ? 'pendiente' : 'aceptada'
            const estadoPasajero = viaje.estado === 'finalizado' ? 'en_destino' : viaje.estado === 'en_curso' ? 'a_bordo' : null
            const { rows: creada } = await db.query(
              `INSERT INTO solicitudes_viaje(
                viaje_id,cliente_id,tipo,estado,origen_calle,origen_altura,origen_codigo_postal,
                destino_calle,destino_altura,destino_codigo_postal,nombre,apellido,dni,telefono,
                cantidad_pasajeros,forma_pago,origen_descripcion,origen_localidad,destino_localidad,
                distancia_km,precio_km,monto
              ) VALUES(
                $1,$2,'pasajero',$3::varchar,'San Martín',$4,'X5800','Belgrano',$5,'X5900',
                $6,$7,$8,$9,1,$10,$11,$12,$13,$14,$15,$16
              ) RETURNING id`,
              [
                viajeId, cliente.id, estado, '100', '200', cliente.nombre, cliente.apellido,
                cliente.dni, cliente.telefono, viaje.indice % 2 === 0 ? 'efectivo' : 'transferencia',
                marker, viaje.origen, viaje.destino,
                viaje.destino === 'Córdoba' ? 250 : 170, comisionista.precio_km ?? 100,
                monto,
              ],
            )
            if (estado !== 'pendiente') {
              await db.query(
                `UPDATE solicitudes_viaje
                 SET resuelto_en=$2::timestamp,estado_pasajero=$3::varchar,
                     subio_en=CASE WHEN $3::varchar IN ('a_bordo','en_destino') THEN $4::timestamp ELSE NULL END,
                     llego_en=CASE WHEN $3::varchar='en_destino' THEN $5::timestamp ELSE NULL END
                 WHERE id=$1`,
                [
                  creada[0].id,
                  `${viaje.fecha}T08:00:00-03:00`,
                  estadoPasajero,
                  `${viaje.fecha}T07:45:00-03:00`,
                  `${viaje.fecha}T12:00:00-03:00`,
                ],
              )
            }
            pasajeros = { rows: creada }
          } else if (Number(pasajeros.rows[0].viaje_id) !== viajeId) {
            throw new Error(`La reserva ${marker} existe en otro viaje`)
          }
          cantidadPasajeros += 1
        }
      }
    }

    etapa = 'ingresos y gastos'
    const { rows: solicitudesEntregadas } = await db.query(
      `SELECT s.id,s.viaje_id,s.tipo,s.monto,s.forma_pago,s.entregada_en,v.fecha::text AS fecha,
              s.origen_localidad,s.destino_localidad
       FROM solicitudes_viaje s JOIN viajes v ON v.id=s.viaje_id
       WHERE s.entregada_en IS NOT NULL
         AND s.contenido_descripcion LIKE $1`,
      [`${TAG}-ENV-%`],
    )
    for (const solicitud of solicitudesEntregadas) {
      const marker = `${TAG}-ING-ENV-${String(solicitud.id).padStart(8,'0')}`
      await db.query(
        `INSERT INTO ingresos(viaje_id,usuario_id,solicitud_id,tipo_servicio,concepto,monto,fecha,forma_pago,estado)
         VALUES($1,$2,$3,'encomienda',$4,$5::numeric,$6::date,$7::varchar,'activo')
         ON CONFLICT(solicitud_id) WHERE estado='activo' AND solicitud_id IS NOT NULL DO NOTHING`,
        [solicitud.viaje_id, comisionista.id, solicitud.id, marker, solicitud.monto, solicitud.fecha,
          solicitud.forma_pago ?? 'efectivo'],
      )
    }

    const { rows: pasajerosEnDestino } = await db.query(
      `SELECT s.id,s.viaje_id,s.monto,s.forma_pago,v.fecha::text AS fecha
       FROM solicitudes_viaje s JOIN viajes v ON v.id=s.viaje_id
       WHERE s.tipo='pasajero' AND s.estado_pasajero='en_destino'
         AND s.origen_descripcion LIKE $1`,
      [`${TAG}-PAX-%`],
    )
    for (const pasajero of pasajerosEnDestino) {
      const marker = `${TAG}-ING-PAX-${String(pasajero.id).padStart(8,'0')}`
      await db.query(
        `INSERT INTO ingresos(viaje_id,usuario_id,solicitud_id,tipo_servicio,concepto,monto,fecha,forma_pago,estado)
         VALUES($1,$2,$3,'pasajero',$4,$5::numeric,$6::date,$7::varchar,'activo')
         ON CONFLICT(solicitud_id) WHERE estado='activo' AND solicitud_id IS NOT NULL DO NOTHING`,
        [pasajero.viaje_id, comisionista.id, pasajero.id, marker, pasajero.monto, pasajero.fecha,
          pasajero.forma_pago ?? 'efectivo'],
      )
    }

    for (const viaje of viajesDemo) {
      if (!['finalizado', 'en_curso', 'cancelado'].includes(viaje.estado)) continue
      const fuelMarker = `${TAG}-GAS-${String(viaje.indice + 1).padStart(3, '0')}-COMB`
      const monto = viaje.destino === 'Córdoba' ? 23000 + (viaje.indice % 4) * 1500 : 16000 + (viaje.indice % 4) * 1000
      await db.query(
        `INSERT INTO gastos(viaje_id,usuario_id,tipo_gasto_id,categoria,monto,fecha,descripcion)
         SELECT $1,$2,$3,'combustible',$4::numeric,$5::date,$6::varchar
         WHERE NOT EXISTS(SELECT 1 FROM gastos g WHERE g.descripcion=$6)`,
        [idsViajes.get(viaje.indice), comisionista.id, tipos.combustible, monto, viaje.fecha, fuelMarker],
      )
      if (viaje.indice % 5 === 0) {
        const marker = `${TAG}-GAS-${String(viaje.indice + 1).padStart(3, '0')}-PEAJE`
        await db.query(
          `INSERT INTO gastos(viaje_id,usuario_id,tipo_gasto_id,categoria,monto,fecha,descripcion)
           SELECT $1,$2,$3,'peaje',$4::numeric,$5::date,$6::varchar
           WHERE NOT EXISTS(SELECT 1 FROM gastos g WHERE g.descripcion=$6)`,
          [idsViajes.get(viaje.indice), comisionista.id, tipos.peaje, 4800 + (viaje.indice % 3) * 500, viaje.fecha, marker],
        )
      }
    }
    const mantenimientoMarker = `${TAG}-GAS-MANTENIMIENTO-MENSUAL`
    await db.query(
      `INSERT INTO gastos(viaje_id,usuario_id,tipo_gasto_id,categoria,monto,fecha,descripcion)
       SELECT NULL,$1,$2,'mantenimiento',$3::numeric,$4::date,$5::varchar
       WHERE NOT EXISTS(SELECT 1 FROM gastos g WHERE g.descripcion=$5)`,
      [comisionista.id, tipos.mantenimiento, 95000, hoy, mantenimientoMarker],
    )

    etapa = 'reportes de rentabilidad'
    const { rows: [perfil] } = await db.query('SELECT nombre,apellido FROM usuarios WHERE id=$1', [comisionista.id])
    const comisionistaNombre = `${perfil.nombre} ${perfil.apellido ?? ''}`.trim()
    const desdePrimero = viajesDemo[0].fecha
    const hastaUltimo = viajesDemo.at(-1).fecha
    const meses = new Set([desdePrimero.slice(0, 7), hastaUltimo.slice(0, 7)])
    for (const viaje of viajesDemo) meses.add(viaje.fecha.slice(0, 7))
    for (const mes of [...meses].sort()) {
      const desde = `${mes}-01`
      const fechaMes = new Date(`${desde}T12:00:00Z`)
      fechaMes.setUTCMonth(fechaMes.getUTCMonth() + 1)
      fechaMes.setUTCDate(0)
      const hasta = isoFecha(fechaMes)
      const demoCode = `${TAG}-${mes}`
      const { rows: existentes } = await db.query(
        "SELECT id FROM reportes_rentabilidad WHERE usuario_id=$1 AND datos_snapshot->>'demo_code'=$2",
        [comisionista.id, demoCode],
      )
      if (existentes.length) continue
      const [ingresos, gastos] = await Promise.all([
        db.query(
          `SELECT i.id,i.fecha::text AS fecha,i.monto::text AS monto,i.concepto,
                  v.id AS viaje_id,v.origen AS viaje_origen,v.destino AS viaje_destino,v.fecha::text AS viaje_fecha
           FROM ingresos i LEFT JOIN viajes v ON v.id=i.viaje_id AND v.usuario_id=i.usuario_id
           WHERE i.usuario_id=$1 AND i.estado='activo' AND i.fecha BETWEEN $2::date AND $3::date
           ORDER BY i.fecha,i.id`,
          [comisionista.id, desde, hasta],
        ),
        db.query(
          `SELECT g.id,g.fecha::text AS fecha,g.monto::text AS monto,t.nombre AS concepto,g.descripcion,
                  v.id AS viaje_id,v.origen AS viaje_origen,v.destino AS viaje_destino,v.fecha::text AS viaje_fecha
           FROM gastos g JOIN tipos_gasto t ON t.id=g.tipo_gasto_id AND t.usuario_id=g.usuario_id
           LEFT JOIN viajes v ON v.id=g.viaje_id AND v.usuario_id=g.usuario_id
           WHERE g.usuario_id=$1 AND g.fecha BETWEEN $2::date AND $3::date
           ORDER BY g.fecha,g.id`,
          [comisionista.id, desde, hasta],
        ),
      ])
      const generadoEn = new Date().toISOString()
      const snapshot = crearDatosSnapshotRentabilidad({
        comisionista: comisionistaNombre,
        desde,
        hasta,
        generadoEn,
        ingresos: ingresos.rows,
        gastos: gastos.rows,
      })
      snapshot.demo = true
      snapshot.demo_code = demoCode
      await db.query(
        `INSERT INTO reportes_rentabilidad(
          usuario_id,periodo_desde,periodo_hasta,generado_en,total_ingresos,total_gastos,
          resultado_economico,version_snapshot,datos_snapshot
        ) VALUES($1,$2,$3,$4,$5,$6,$7,1,$8::jsonb)`,
        [comisionista.id, desde, hasta, generadoEn, snapshot.total_ingresos,
          snapshot.total_gastos, snapshot.resultado_economico, JSON.stringify(snapshot)],
      )
    }

    etapa = 'verificación final'
    const { rows: [final] } = await db.query(
      `SELECT
       (SELECT count(*)::int FROM viajes WHERE usuario_id=$1 AND serie_id=ANY($2::uuid[])) AS viajes,
       (SELECT count(*)::int FROM solicitudes_viaje s JOIN viajes v ON v.id=s.viaje_id
        WHERE v.usuario_id=$1 AND s.tipo='encomienda' AND s.contenido_descripcion LIKE $3) AS encomiendas,
       (SELECT count(*)::int FROM solicitudes_viaje s JOIN viajes v ON v.id=s.viaje_id
        WHERE v.usuario_id=$1 AND s.tipo='pasajero' AND s.origen_descripcion LIKE $4) AS pasajeros,
       (SELECT count(*)::int FROM ingresos i WHERE i.usuario_id=$1 AND i.concepto LIKE $5) AS ingresos,
       (SELECT count(*)::int FROM gastos g WHERE g.usuario_id=$1 AND g.descripcion LIKE $6) AS gastos`,
      [comisionista.id, viajesDemo.map((viaje) => viaje.serie), `${TAG}-ENV-%`, `${TAG}-PAX-%`, `${TAG}-ING-%`, `${TAG}-GAS-%`],
    )
    if (final.viajes !== 90) throw new Error(`Carga incompleta: ${final.viajes} viajes`)
    await db.query('COMMIT')
    console.log(JSON.stringify({
      target: process.env.DB_NAME,
      comisionista: COMISIONISTA_EMAIL,
      clientesCreados: clientes.length,
      viajes: final.viajes,
      encomiendas: cantidadPaquetes,
      pasajerosReservas: cantidadPasajeros,
      ingresos: final.ingresos,
      gastos: final.gastos,
      periodo: { desde: viajesDemo[0].fecha, hasta: viajesDemo.at(-1).fecha },
      databaseDeletes: 0,
      noCredentialsChanged: true,
    }, null, 2))
  } catch (error) {
    await db.query('ROLLBACK')
    console.error(`Carga revertida en ${etapa}: ${error.message}`)
    process.exitCode = 1
  } finally {
    db.release()
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
