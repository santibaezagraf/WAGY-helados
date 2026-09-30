-- BALANCE: solo pedidos ENVIADOS, plata solo si está PAGADA, y sección de "no cobrado".
--
-- Antes el balance sumaba todo pedido no cancelado (incluidos borradores, pendientes
-- en cocina y pedidos sin cobrar), así que `ingreso_total` y `efectivo_final` eran
-- lo que se "debería" cobrar, no lo que entró.
--
-- Ahora, sobre los pedidos con `estado = 'enviado'` y `fecha_entrega` en el rango
-- (medio-abierto, como siempre):
--   * helados vendidos (total_agua/total_crema): TODOS los enviados, estén pagos o no.
--   * plata_efectivo / plata_transferencia: solo los `pagado = true`.
--   * costo de envío: SIEMPRE, sin importar `pagado` — el mensajero cobra igual.
--   * no cobrado: los enviados con `pagado` false/null → plata y helados que representan.
--
-- `pagado` es nullable: null se trata como no pagado (coalesce).
-- Los gastos no cambian (created_at, activo = true).
--
-- Cambia el tipo de retorno (columnas nuevas) → hay que DROP + CREATE, `create or
-- replace` no alcanza.

drop function if exists public.obtener_balance(timestamp with time zone, timestamp with time zone);

create function public.obtener_balance(fecha_inicio timestamp with time zone, fecha_fin timestamp with time zone)
 returns table(
   total_agua numeric,
   total_crema numeric,
   plata_transferencia numeric,
   plata_efectivo numeric,
   costo_envio_total numeric,
   cantidad_envios numeric,
   total_gastos numeric,
   cantidad_gastos numeric,
   efectivo_final numeric,
   ingreso_total numeric,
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
        case when coalesce(pagado, false) and metodo_pago = 'transferencia'
             then coalesce(precio_total, 0)
             else 0 end
      ), 0) as p_transferencia,

      coalesce(sum(
        case when coalesce(pagado, false) and metodo_pago = 'efectivo'
             then coalesce(precio_total, 0)
             else 0 end
      ), 0) as p_efectivo,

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
    p.p_transferencia,
    p.p_efectivo,
    p.c_envio,
    p.q_envios,
    g.t_gastos,
    g.q_gastos,
    (p.p_efectivo - p.c_envio - g.t_gastos) as efectivo_final,
    (p.p_efectivo + p.p_transferencia) as ingreso_total,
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

-- Igual que las funciones anteriores: sin security definer, así que la RLS sigue
-- protegiendo las tablas. Se restituyen los grants que el DROP se llevó.
revoke all on function public.obtener_balance(timestamp with time zone, timestamp with time zone) from public;
grant execute on function public.obtener_balance(timestamp with time zone, timestamp with time zone) to authenticated;
