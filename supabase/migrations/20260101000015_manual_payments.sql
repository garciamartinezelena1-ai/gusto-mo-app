-- Gusto Mo · 0015 manual payments (GCash / bank transfer) until a payment gateway is connected.
-- Flow: seller picks a plan -> server creates a PENDING payment with a reference code (amount copied from `plans`)
-- -> seller pays the owner's account -> taps "I paid" -> admin confirms -> fulfil_payment() activates the plan.

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(label) between 2 and 40),         -- e.g. GCash, Maya, BDO
  account_name text not null check (char_length(account_name) between 2 and 80),
  account_number text not null check (char_length(account_number) between 3 and 40),
  note text check (char_length(note) <= 200),
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.payment_methods enable row level security;
create policy pm_read on public.payment_methods for select to authenticated using (active or is_admin());
create policy pm_admin_ins on public.payment_methods for insert to authenticated with check (is_admin());
create policy pm_admin_upd on public.payment_methods for update to authenticated using (is_admin()) with check (is_admin());
create policy pm_admin_del on public.payment_methods for delete to authenticated using (is_admin());

alter table public.payments add column if not exists user_note text check (char_length(user_note) <= 120);
alter table public.payments add column if not exists proof_submitted_at timestamptz;

-- 1) seller asks to buy a plan: reuse the open request if any
create or replace function public.request_manual_payment(p_plan text)
returns table (id uuid, ref text, amount_centavos integer, plan text, submitted boolean)
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); pr public.plans; p public.payments; n integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_plan not in ('plus','business') then raise exception 'bad_plan'; end if;
  if public.is_banned(uid) then raise exception 'banned' using errcode = '42501'; end if;
  select * into pr from public.plans where code = p_plan::plan_code and active;
  if not found then raise exception 'bad_plan'; end if;
  select * into p from public.payments
    where user_id = uid and provider = 'manual' and status = 'pending' and product = p_plan order by created_at desc limit 1;
  if not found then
    select count(*) into n from public.payments where user_id = uid and provider = 'manual' and status = 'pending';
    if n >= 3 then raise exception 'too_many_pending'; end if;
    insert into public.payments (user_id, type, product, amount_centavos, status, provider, provider_ref)
      values (uid, p_plan::payment_type, p_plan, pr.price_centavos, 'pending', 'manual',
              'GM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)))
      returning * into p;
  end if;
  return query select p.id, p.provider_ref, p.amount_centavos, p.product, (p.proof_submitted_at is not null);
end $$;

-- 2) seller says "I paid"
create or replace function public.mark_payment_sent(p_payment uuid, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  update public.payments set proof_submitted_at = now(), user_note = nullif(left(trim(coalesce(p_note, '')), 120), ''), updated_at = now()
    where id = p_payment and user_id = uid and provider = 'manual' and status = 'pending';
  if not found then raise exception 'not_found'; end if;
  perform public._notify(a.user_id, 'shop_update', 'Pago por confirmar', 'Hay un pago manual esperando confirmación.', '/admin/payments', 1::smallint)
    from public.admin_users a;
end $$;

-- 3) admin queue
create or replace function public.admin_pending_payments()
returns table (id uuid, created_at timestamptz, proof_submitted_at timestamptz, plan text, amount_centavos integer, ref text, note text, user_id uuid, user_name text)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select p.id, p.created_at, p.proof_submitted_at, p.product, p.amount_centavos, p.provider_ref, p.user_note, p.user_id, pr.display_name
    from public.payments p join public.profiles pr on pr.id = p.user_id
    where p.provider = 'manual' and p.status = 'pending'
    order by (p.proof_submitted_at is null), coalesce(p.proof_submitted_at, p.created_at) desc;
end $$;

-- 4) admin confirms or rejects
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
    perform public._notify(p.user_id, 'shop_update', 'Plan activado', 'Recibimos tu pago. Tu plan ya está activo. ¡Gracias!', '/me/listings', 1::smallint);
  elsif p_action = 'reject' then
    update public.payments set status = 'failed', updated_at = now() where id = p.id;
    perform public._notify(p.user_id, 'shop_update', 'Pago no confirmado', 'No pudimos confirmar tu pago. Revisa la referencia y vuelve a intentarlo.', '/plans', 1::smallint);
  else raise exception 'bad_action'; end if;
end $$;

revoke execute on function public.request_manual_payment(text), public.mark_payment_sent(uuid, text),
  public.admin_pending_payments(), public.admin_resolve_payment(uuid, text) from public, anon;
grant execute on function public.request_manual_payment(text), public.mark_payment_sent(uuid, text),
  public.admin_pending_payments(), public.admin_resolve_payment(uuid, text) to authenticated;
