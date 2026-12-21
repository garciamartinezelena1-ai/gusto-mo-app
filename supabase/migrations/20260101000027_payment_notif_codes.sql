-- Gusto Mo · 0027 payment notifications carry a code in `body`; the app shows it in the reader's language.
create or replace function public.mark_payment_sent(p_payment uuid, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  update public.payments set proof_submitted_at = now(), user_note = nullif(left(trim(coalesce(p_note, '')), 120), ''), updated_at = now()
    where id = p_payment and user_id = uid and provider = 'manual' and status = 'pending';
  if not found then raise exception 'not_found'; end if;
  perform public._notify(a.user_id, 'shop_update', 'Pago por confirmar', 'pay_pending', '/admin/payments', 1::smallint)
    from public.admin_users a;
end $$;

create or replace function public.admin_resolve_payment(p_payment uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into p from public.payments where id = p_payment and provider = 'manual' for update;
  if not found or p.status <> 'pending' then raise exception 'not_pending'; end if;
  if p_action = 'confirm' then
    update public.payments set status = 'paid', updated_at = now() where id = p.id;
    perform public.fulfil_payment(p.id);
    perform public._notify(p.user_id, 'shop_update', 'Plan activado', 'pay_ok', '/me/listings', 1::smallint);
  elsif p_action = 'reject' then
    update public.payments set status = 'failed', updated_at = now() where id = p.id;
    perform public._notify(p.user_id, 'shop_update', 'Pago no confirmado', 'pay_failed', '/plans', 1::smallint);
  else raise exception 'bad_action'; end if;
end $$;

update public.notifications set body = 'pay_pending' where body = 'Hay un pago manual esperando confirmación.';
update public.notifications set body = 'pay_ok' where body = 'Recibimos tu pago. Tu plan ya está activo. ¡Gracias!';
update public.notifications set body = 'pay_failed' where body = 'No pudimos confirmar tu pago. Revisa la referencia y vuelve a intentarlo.';
