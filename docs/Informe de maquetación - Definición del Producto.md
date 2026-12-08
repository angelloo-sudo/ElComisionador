# Informe de maquetación — Definición del Producto (rediseño ComiTrack)

Documento revisado: `Definición del Producto - ComiTrack (diseño).docx` y `DefinicionProductoVF.pdf` (94 páginas: portada + 93 numeradas).
Fuente: `Definicion del Producto - Version 2.3.pdf` (versión del equipo con el Sprint 4, 130 páginas).

## 1. Cambios del equipo incorporados

Se mantuvo el mismo diseño. Respecto de la versión anterior, el equipo agregó:

- **Capítulo 2:** el párrafo sobre el cangurito como mascota, con su imagen.
- **Sprint 4 en el capítulo 7:** US49 a US56, con descripción, criterios de aceptación y prototipos.
- **Historial de cambios:** la versión 2.3 (04/12/2026).

## 2. Correcciones aplicadas

Los números de página son los impresos al pie.

| # | Ubicación | Antes | Después | Tipo |
|---|---|---|---|---|
| 1 | Cap. 1, Propósito (p. 2) | adoptada(Scrum + Kanban) | adoptada (Scrum + Kanban) | Puntuación (espacio) |
| 2 | Índice (p. 1) y título del cap. 6 (p. 10) | 6. Epicas y User stories asociadas | 6. Épicas y User stories asociadas | Ortografía (tilde) |
| 3 | Títulos de épica (pp. 64 y 70) | Epica 6 / Epica 7 | Épica 6 / Épica 7 | Ortografía (tilde) |
| 4 | US06, CA04 (p. 21) | presentacion personal | presentación personal | Ortografía (tilde) |
| 5 | US11, resultado del caso 4 (p. 31) | recibio (2 veces), encontro | recibió, encontró | Ortografía (tildes) |
| 6 | US15, resultado del caso 2 (p. 39) | creo (2 veces), miercoles | creó, miércoles | Ortografía (tildes) |
| 7 | US22, CA02 (p. 48) | “Subio” | “Subió” (como en CA03 y CA05) | Ortografía (tilde) |
| 8 | US29, resultado del caso 1 (p. 59) | encontro, dejo, eliminacion fisica, cancelacion | encontró, dejó, eliminación física, cancelación | Ortografía (tildes) |
| 9 | US29, resultado del caso 3 (p. 59) | Anonimo, siguio, habilito | Anónimo, siguió, habilitó | Ortografía (tildes) |
| 10 | Título de US32 (p. 63) | Registrar informacion de pago | Registrar información de pago | Ortografía (tilde) |
| 11 | US43, CA03 (p. 73) | la opcion “Ver detalle” | la opción “Ver detalle” | Ortografía (tilde) |
| 12 | Índice (p. 1) y títulos 9.1, 9.2 y 9.3 (p. 87) | Maquina de Transición… | Máquina de Transición… | Ortografía (tilde) |
| 13 | Historial, versión 2.1 (p. 93) | se actualizo el indice | se actualizó el índice | Ortografía (tildes) |
| 14 | Historial, versión 2.3 (p. 93) | Se agrego logo | Se agregó logo | Ortografía (tilde) |
| 15 | Títulos de US31, US36 a US39 y US49 a US56 (pp. 61 a 83) | «US31 – …», «US56– …» (raya, y sin espacio en US56) | «US31 - …», «US56 - …» | Formato (mismo guion que las demás US) |
| 16 | Criterios de aceptación de US49 a US56 (pp. 77 a 84) | 65 párrafos sueltos «CA01: …» | Viñetas, como en el resto del documento | Diseño |

No se cambiaron:

- «solo» sin tilde: es correcto según la RAE.
- Los mensajes de la API citados entre comillas, por ejemplo «El email ya esta registrado»: son el texto literal que devuelve el sistema.

## 3. Conservación del contenido

Se comparó palabra por palabra, de forma automática, el PDF fuente con el exportado desde el nuevo .docx.

| Sección | Fuente | Nuevo | Diferencias |
|---|---|---|---|
| Portada | 56 palabras | 56 palabras | Ninguna |
| Índice (títulos y numeración) | 92 palabras | 92 palabras | Solo las correcciones 2 y 12 |
| Texto fuera de tablas | 11.586 palabras | 11.588 palabras | Solo las correcciones del cuadro. Las dos palabras de más salen de separar «adoptada (Scrum» y «US56 -». Mismo orden |
| Tablas | — | — | Solo las correcciones 5, 6, 8, 9, 13 y 14, y los encabezados repetidos al continuar en otra página |
| Imágenes (prototipos, diagramas y canguro) | 111 | 111 | Ninguna. Mismo tamaño y mismo orden |

Hay tres adaptaciones técnicas, ninguna de contenido:

1. **Números de página del índice:** son campos de Word. Se actualizan con clic derecho → *Actualizar campos*.
2. **Vínculo del DER:** el vínculo «Diagrama Entidad-Relación renderizado» (Mermaid) se conservó completo, con sus 2.894 caracteres.
   - Word recorta los vínculos tan largos al guardar, así que se restauró en el .docx y en el PDF. Si alguien vuelve a guardar el .docx desde Word, conviene comprobar que el vínculo siga abriendo el diagrama.
3. **Vínculo espurio en US02 (CA04):** el vínculo automático a `http://nuevamente.aa` sobre la palabra «nuevamente.» no se reprodujo. El texto se conservó.

## 4. Revisión de maquetación

- **Cangurito:** está en las 94 páginas, siempre en la misma posición del pie, sin superponerse con nada.
- **Numeración:** es correlativa del 1 al 93; la portada no se numera.
- **Títulos:** tienen tres niveles de jerarquía y aparecen en el panel de navegación de Word. Las épicas, las US, las etiquetas y los casos de prueba tienen su propio estilo.
- **Criterios de aceptación:** todas las US (US01 a US56) usan ahora el mismo formato de viñeta.
- **Tablas:**
  - Las de casos de prueba no se cortan entre páginas.
  - En las de resultados, el Estado tiene color: verde para Aprobado, rojo para Fallido y ámbar para No ejecutado.

## 5. Detalles de contenido que no se tocaron

**Casos de prueba con estado Fallido o No ejecutado:** son resultados de prueba, no errores de redacción.

- US14, caso 2: Fallido.
- US15, caso 3: No ejecutado.
- US29, casos 1, 2 y 3: Fallido.
- US30, casos 2, 3 y 4: Fallido.

Conviene confirmar que se quiera entregar así.
