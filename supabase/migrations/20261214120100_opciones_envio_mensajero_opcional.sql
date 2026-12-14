alter table public.opciones_envio
  drop constraint opciones_envio_mensajero_check,
  add constraint opciones_envio_mensajero_check check (char_length(btrim(mensajero)) <= 100);
