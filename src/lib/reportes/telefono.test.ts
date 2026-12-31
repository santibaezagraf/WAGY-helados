import { describe, expect, it } from 'vitest'
import { unificarTelefono } from './telefono'

describe('unificarTelefono', () => {
    it.each([
        '+54 9 3442 47-5112',
        '+543442475112',
        '5493442475112',
        '9 3442 47-5112',
        '03442 475112',
        '3442-475112',
        '3442 15 475112',
        '+54 9 3442 15 47-5112',
        '15 475112',
        '475112',
        ' . 9 3442 47-5112',
        '475112|',
    ])('"%s" es el mismo cliente', (crudo) => {
        expect(unificarTelefono(crudo)).toBe('3442475112')
    })

    it('respeta la característica de otras ciudades', () => {
        expect(unificarTelefono('+54 9 11 6478-2290')).toBe('1164782290')
        expect(unificarTelefono('542235440115')).toBe('2235440115')
        expect(unificarTelefono('3447512134')).toBe('3447512134')
    })

    it.each(['', '.', 'buscaron', '111', '1', '111111', '0000000000', '47511', null, undefined])(
        '%j no es un teléfono',
        (crudo) => {
            expect(unificarTelefono(crudo)).toBeNull()
        },
    )
})
