export const opinionesIniciales = [
  { nombre: 'Lucía M.', rol: 'Cliente', texto: 'Pude coordinar el envío de un paquete con más claridad y seguir cada paso desde el mismo lugar.', ejemplo: true },
  { nombre: 'Marcos R.', rol: 'Comisionista', texto: 'Me resulta práctico organizar los viajes y tener los pedidos de encomiendas ordenados.', ejemplo: true },
  { nombre: 'Sofía G.', rol: 'Cliente', texto: 'Encontré una forma sencilla de ponerme en contacto y saber cuándo llegaba mi encomienda.', ejemplo: true },
]

export const opinionesDemo = [
  { nombre: 'Valentina Acosta', rol: 'Cliente', texto: 'Solicité una encomienda desde el celular y pude revisar el estado sin tener que preguntar a cada rato.', ejemplo: true },
  { nombre: 'Diego Ferreyra', rol: 'Comisionista', texto: 'Ahora tengo más ordenados los pedidos de cada viaje. Me ahorra bastante tiempo al preparar la salida.', ejemplo: true },
  { nombre: 'Camila Benítez', rol: 'Cliente', texto: 'La búsqueda de viajes es clara. Como sugerencia, estaría bueno poder guardar los recorridos que consulto seguido.', ejemplo: true },
  { nombre: 'Nicolás Herrera', rol: 'Comisionista', texto: 'Me sirve para organizar el recorrido y tener a mano los datos de las personas que esperan un paquete.', ejemplo: true },
  { nombre: 'Micaela Sosa', rol: 'Cliente', texto: 'Pude coordinar el retiro con mi familia y seguir los cambios de estado. Fue bastante simple.', ejemplo: true },
  { nombre: 'Tomás Pereyra', rol: 'Comisionista', texto: 'La gestión de clientes y solicitudes está bien resuelta; encuentro rápido qué tengo pendiente para cada viaje.', ejemplo: true },
  { nombre: 'Agustina Molina', rol: 'Cliente', texto: 'Consulté varias opciones de viaje antes de decidir. La información del recorrido me ayudó a elegir.', ejemplo: true },
  { nombre: 'Federico Navarro', rol: 'Comisionista', texto: 'Me gusta tener encomiendas y pasajeros organizados por recorrido. Al principio me costó ubicar algunos filtros.', ejemplo: true },
  { nombre: 'Julieta Ríos', rol: 'Cliente', texto: 'El seguimiento me dio tranquilidad: sabía cuándo habían retirado mi paquete y cuándo llegó.', ejemplo: true },
  { nombre: 'Santiago Cabrera', rol: 'Comisionista', texto: 'Publicar un viaje y revisar las solicitudes lleva pocos pasos. La uso sobre todo para mantener el día organizado.', ejemplo: true },
  { nombre: 'Florencia Luna', rol: 'Cliente', texto: 'Me resultó fácil pedir el envío. La pantalla tiene bastante información, pero está presentada con claridad.', ejemplo: true },
  { nombre: 'Bruno Giménez', rol: 'Comisionista', texto: 'Puedo revisar qué clientes esperan confirmación y preparar mejor cada recorrido.', ejemplo: true },
  { nombre: 'Rocío Maldonado', rol: 'Cliente', texto: 'Encontré un viaje que me servía y pude consultar los detalles antes de anotarme. Todo bastante directo.', ejemplo: true },
  { nombre: 'Matías Domínguez', rol: 'Comisionista', texto: 'El historial de operaciones me ayuda a no perder de vista entregas y solicitudes anteriores.', ejemplo: true },
  { nombre: 'Carolina Torres', rol: 'Cliente', texto: 'Me gustó poder ver el avance de la encomienda en un solo lugar. La experiencia fue sencilla.', ejemplo: true },
  { nombre: 'Pablo Aguirre', rol: 'Comisionista', texto: 'Organizo mis viajes con más previsión y puedo consultar los datos de cada envío cuando los necesito.', ejemplo: true },
  { nombre: 'Milagros Figueroa', rol: 'Cliente', texto: 'La solicitud fue rápida. Me gustaría recibir más avisos cuando cambia el estado, pero pude seguir el recorrido desde la app.', ejemplo: true },
]

export function completarOpiniones(publicadas) {
  const clave = (opinion) => `${opinion.nombre}|${opinion.texto}`
  const clavesPublicadas = new Set(publicadas.map(clave))
  const adicionales = [...opinionesIniciales, ...opinionesDemo].filter((opinion) => !clavesPublicadas.has(clave(opinion)))
  return [...publicadas, ...adicionales.slice(0, Math.max(0, 20 - publicadas.length))].slice(0, 30)
}
