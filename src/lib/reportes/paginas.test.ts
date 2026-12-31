import { describe, expect, it, vi } from 'vitest'
import { leerTodo } from './paginas'

/** Simula una tabla que entrega como mucho `tope` filas por pedido. */
const tabla = (cantidad: number, tope: number) => {
    const filas = Array.from({ length: cantidad }, (_, i) => ({ id: (i + 1) * 3 }))
    return vi.fn(async (despuesDe: number) => filas.filter((f) => f.id > despuesDe).slice(0, tope))
}

describe('leerTodo', () => {
    it('junta más filas que el tope de una página, sin repetir', async () => {
        const filas = await leerTodo(tabla(2500, 1000))
        expect(filas).toHaveLength(2500)
        expect(new Set(filas.map((f) => f.id)).size).toBe(2500)
    })

    it('no se corta si el servidor entrega menos de lo que se le pide', async () => {
        expect(await leerTodo(tabla(250, 100))).toHaveLength(250)
    })

    it('sin filas devuelve vacío', async () => {
        expect(await leerTodo(tabla(0, 1000))).toEqual([])
    })

    it('si una página falla, falla todo: nunca devuelve un total a medias', async () => {
        const leer = tabla(2500, 1000)
        leer.mockImplementationOnce(leer.getMockImplementation()!)
        leer.mockRejectedValueOnce(new Error('timeout'))
        await expect(leerTodo(leer)).rejects.toThrow('timeout')
    })
})
