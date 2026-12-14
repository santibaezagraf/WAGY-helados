-- BALANCE: "venta total" incluye lo no cobrado, y sale "ganancia neta".
--
-- Pedido del cliente (2026-12-14): el balance mostraba la plata COBRADA (pagado =
-- true) como ingreso, y el efectivo final restaba envíos y gastos solo del
-- efectivo cobrado. Ahora, sobre los mismos pedidos (`estado = 'enviado'`,
-- `fecha_entrega` en el rango medio-abierto):
--
--   * venta_total: precio_total de TODOS los enviados, pagados o no.
--   * venta_efectivo / venta_transferencia: lo mismo, abierto por método de pago
--     (también incluye lo no cobrado).
--   * ganancia_neta = venta_total − costo de envíos − gastos.
--   * envíos, gastos, "no cobrado" y helados: sin cambios.
--
-- Reemplaza `ingreso_total`, `efectivo_final`, `plata_efectivo` y
-- `plata_transferencia` (nombres nuevos a propósito: los viejos significaban
-- "cobrado", y reusarlos con otra semántica confundiría a quien lea el código).
--
-- Cambia el tipo de retorno → DROP + CREATE.

drop function if exists public.obtener_balance(timestamp with time zone, timestamp with time zone);

create function public.obtener_balance(fecha_inicio timestamp with time zone, fecha_fin timestamp with time zone)
 returns table(
   total_agua numeric,
   total_crema numeric,
   venta_transferencia numeric,
   venta_efectivo numeric,
   venta_total numeric,
   costo_envio_total numeric,
   cantidad_envios numeric,
   total_gastos numeric,
   cantidad_gastos numeric,
   ganancia_neta numeric,
   plata_no_cobrada numeric,
   helados_no_cobrados numeric,
   agua_no_cobrada numeric,
   crema_no_cobrada numeric,
   cantidad_pedidos_no_cobrados numeric
 )
 language plpgsql
as $function$
begin
  return query

  with resumen_pedidos as (
    select
      coalesce(sum(cantidad_agua), 0)::numeric as t_agua,
      coalesce(sum(cantidad_crema), 0)::numeric as t_crema,

      coalesce(sum(
        case when metodo_pago = 'transferencia' then coalesce(precio_total, 0) else 0 end
      ), 0) as v_transferencia,

      coalesce(sum(
        case when metodo_pago = 'efectivo' then coalesce(precio_total, 0) else 0 end
      ), 0) as v_efectivo,

      coalesce(sum(coalesce(precio_total, 0)), 0) as v_total,

      coalesce(sum(costo_envio), 0) as c_envio,

      count(case when costo_envio > 0 then 1 else null end)::numeric as q_envios,

      coalesce(sum(
        case when not coalesce(pagado, false)
             then coalesce(precio_total, 0)
             else 0 end
      ), 0) as p_no_cobrada,

      coalesce(sum(
        case when not coalesce(pagado, false)
             then coalesce(cantidad_agua, 0) + coalesce(cantidad_crema, 0)
             else 0 end
      ), 0)::numeric as h_no_cobrados,

      coalesce(sum(
        case when not coalesce(pagado, false)
             then coalesce(cantidad_agua, 0)
             else 0 end
      ), 0)::numeric as a_no_cobrada,

      coalesce(sum(
        case when not coalesce(pagado, false)
             then coalesce(cantidad_crema, 0)
             else 0 end
      ), 0)::numeric as c_no_cobrada,

      count(case when not coalesce(pagado, false) then 1 else null end)::numeric as q_no_cobrados

    from public.pedidos
    where fecha_entrega >= fecha_inicio
      and fecha_entrega <  fecha_fin
      and estado = 'enviado'
  ),

  resumen_gastos as (
    select
      coalesce(sum(monto), 0)::numeric as t_gastos,
      count(*)::numeric as q_gastos
    from public.gastos
    where created_at >= fecha_inicio
      and created_at <  fecha_fin
      and activo = true
  )

  select
    p.t_agua,
    p.t_crema,
    p.v_transferencia,
    p.v_efectivo,
    p.v_total,
    p.c_envio,
    p.q_envios,
    g.t_gastos,
    g.q_gastos,
    (p.v_total - p.c_envio - g.t_gastos) as ganancia_neta,
    p.p_no_cobrada,
    p.h_no_cobrados,
    p.a_no_cobrada,
    p.c_no_cobrada,
    p.q_no_cobrados
  from resumen_pedidos p
  cross join resumen_gastos g;
end;
$function$
;

-- Sin security definer: la RLS sigue protegiendo las tablas. Se restituyen los
-- grants que el DROP se llevó.
revoke all on function public.obtener_balance(timestamp with time zone, timestamp with time zone) from public;
grant execute on function public.obtener_balance(timestamp with time zone, timestamp with time zone) to authenticated;
