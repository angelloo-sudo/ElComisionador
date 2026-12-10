import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { completarOpiniones, opinionesDemo, opinionesIniciales } from './opinionesDemo.js'

describe('opiniones de demostración', () => {
  it('ofrece veinte ejemplos como respaldo cuando la API no está disponible', () => {
    assert.equal(opinionesIniciales.length + opinionesDemo.length, 20)
    assert.ok([...opinionesIniciales, ...opinionesDemo].every((opinion) => opinion.ejemplo))
  })

  it('completa hasta veinte sin reemplazar las opiniones publicadas', () => {
    const publicadas = opinionesIniciales.map((opinion, id) => ({ ...opinion, id, ejemplo: undefined }))
    const resultado = completarOpiniones(publicadas)

    assert.equal(resultado.length, 20)
    assert.deepEqual(resultado.slice(0, publicadas.length), publicadas)
    assert.equal(resultado.filter((opinion) => opinion.ejemplo).length, 17)
  })

  it('limita el total a treinta cuando ya hay muchas opiniones publicadas', () => {
    const publicadas = Array.from({ length: 30 }, (_, id) => ({ id, nombre: `Usuario ${id}`, texto: `Opinion publicada numero ${id}` }))

    assert.deepEqual(completarOpiniones(publicadas), publicadas)
  })
})
