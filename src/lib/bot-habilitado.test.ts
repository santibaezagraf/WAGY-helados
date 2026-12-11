import { afterEach, describe, expect, it, vi } from 'vitest'
import { botHabilitado, esAccionDelBot } from './bot-habilitado'

describe('botHabilitado', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it('se prende solo con el literal "1"', () => {
        vi.stubEnv('NEXT_PUBLIC_BOT_HABILITADO', '1')
        expect(botHabilitado()).toBe(true)
    })

    // Opt-in: cualquier otra cosa (incluido no tenerla, el caso de prod) apaga
    // el bot. Un fail-open acá le mostraría al cliente funciones que no sirven.
    it.each([
        ['vacía', ''],
        ['true', 'true'],
        ['0', '0'],
        ['con espacio', ' 1'],
    ])('queda apagado con valor %s', (_nombre, valor) => {
        vi.stubEnv('NEXT_PUBLIC_BOT_HABILITADO', valor)
        expect(botHabilitado()).toBe(false)
    })

    it('queda apagado si la variable no existe', () => {
        vi.stubEnv('NEXT_PUBLIC_BOT_HABILITADO', undefined)
        expect(botHabilitado()).toBe(false)
    })
})

describe('esAccionDelBot', () => {
    it.each(['chat.ver', 'chat.escribir', 'chat.moderar', 'modelos.ver', 'alertas.resolver'] as const)(
        '%s depende del bot',
        (accion) => {
            expect(esAccionDelBot(accion)).toBe(true)
        },
    )

    it.each(['pedidos.ver', 'pedidos.escribir', 'envio.escribir', 'balances.ver', 'gastos.escribir', 'precios.escribir', 'actividad.ver', 'perfil.editar'] as const)(
        '%s no depende del bot',
        (accion) => {
            expect(esAccionDelBot(accion)).toBe(false)
        },
    )
})
