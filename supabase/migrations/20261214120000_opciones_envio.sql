create table public.opciones_envio (
  id integer generated always as identity primary key,
  etiqueta text not null check (char_length(btrim(etiqueta)) between 1 and 40),
  mensajero text not null check (char_length(btrim(mensajero)) between 1 and 100),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  activa boolean not null default true
);

create unique index opciones_envio_color_activo
  on public.opciones_envio (lower(color)) where activa;

alter table public.opciones_envio enable row level security;
revoke all on public.opciones_envio from public, anon, authenticated;
grant select, insert, update on public.opciones_envio to authenticated, service_role;

create policy opciones_envio_select_auth on public.opciones_envio
  for select to authenticated using (true);
create policy opciones_envio_insert_admin on public.opciones_envio
  for insert to authenticated with check (public.es_admin());
create policy opciones_envio_update_admin on public.opciones_envio
  for update to authenticated using (public.es_admin()) with check (public.es_admin());

alter table public.pedidos
  add column opcion_envio_id integer references public.opciones_envio (id) on delete restrict,
  add constraint pedidos_opcion_envio_estado_check
    check (opcion_envio_id is null or estado = 'enviado');

create index pedidos_opcion_envio_id_idx on public.pedidos (opcion_envio_id)
  where opcion_envio_id is not null;

create function public.validar_opcion_envio_pedido()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.estado is distinct from 'enviado' then
    new.opcion_envio_id := null;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.estado = 'enviado' then
      -- La reasignación de mensajero y las ediciones del pedido conservan el
      -- despacho original. Las acciones de WhatsApp actualizan estos campos
      -- por separado, sin incluir estado ni opcion_envio_id en su UPDATE.
      new.mensaje_enviado := old.mensaje_enviado;
      new.enviado_at := old.enviado_at;
      new.enviado_por_nombre := old.enviado_por_nombre;

      -- Un pedido histórico puede conservar su opción aunque se desactive.
      if new.opcion_envio_id is not distinct from old.opcion_envio_id then
        return new;
      end if;
    end if;
  end if;

  if new.opcion_envio_id is not null then
    -- Serializa la asignación con una desactivación concurrente.
    perform 1 from public.opciones_envio
      where id = new.opcion_envio_id and activa for share;
    if not found then
      raise exception using errcode = 'PVE01', message = 'La opción de envío ya no está activa.';
    end if;
  end if;

  return new;
end;
$$;

create trigger validar_opcion_envio_pedido
  before insert or update of estado, opcion_envio_id on public.pedidos
  for each row execute function public.validar_opcion_envio_pedido();
