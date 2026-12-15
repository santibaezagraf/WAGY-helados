import { describe, expect, it } from "vitest"
import {
  textoCantidadEnvios,
  textoCantidadGastos,
  textoCantidadPedidos,
  textoHeladosSinCobrar,
  textoPedidosSinPagar,
} from "./balance-texto"

describe("textoCantidadPedidos", () => {
  it("singular solo con 1", () => {
    expect(textoCantidadPedidos(1)).toBe("1 pedido")
    expect(textoCantidadPedidos(0)).toBe("0 pedidos")
    expect(textoCantidadPedidos(5)).toBe("5 pedidos")
  })
})

describe("textoHeladosSinCobrar", () => {
  it("desglose por tipo + cantidad de pedidos entre paréntesis", () => {
    expect(textoHeladosSinCobrar(200, 120, 5)).toBe("200 de agua + 120 de crema (5 pedidos)")
  })

  it("un solo pedido va en singular", () => {
    expect(textoHeladosSinCobrar(0, 30, 1)).toBe("0 de agua + 30 de crema (1 pedido)")
  })

  it("null/undefined (RPC sin datos) cae a cero", () => {
    expect(textoHeladosSinCobrar(null, undefined, null)).toBe("0 de agua + 0 de crema (0 pedidos)")
  })
})

describe("textoPedidosSinPagar", () => {
  it("concuerda en número", () => {
    expect(textoPedidosSinPagar(1)).toBe("1 pedido enviado sin pagar")
    expect(textoPedidosSinPagar(3)).toBe("3 pedidos enviados sin pagar")
    expect(textoPedidosSinPagar(null)).toBe("0 pedidos enviados sin pagar")
  })
})

describe("textoCantidadEnvios / textoCantidadGastos", () => {
  it("singular solo con 1", () => {
    expect(textoCantidadEnvios(1)).toBe("1 envío")
    expect(textoCantidadEnvios(12)).toBe("12 envíos")
    expect(textoCantidadEnvios(null)).toBe("0 envíos")
    expect(textoCantidadGastos(1)).toBe("1 gasto")
    expect(textoCantidadGastos(4)).toBe("4 gastos")
    expect(textoCantidadGastos(undefined)).toBe("0 gastos")
  })
})
