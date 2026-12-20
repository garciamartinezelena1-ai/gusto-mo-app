-- A person can delete their own text/photo messages. Soft delete: the content is wiped but the row stays
-- (keeps the conversation order and any report that points at it).
alter table public.messages add column if not exists deleted_at timestamptz;
alter table public.messages drop constraint if exists messages_check;
alter table public.messages add constraint messages_text_check
  check (kind <> 'text' or deleted_at is not null or (body is not null and char_length(btrim(body)) > 0));

create or replace function public.delete_message(p_message uuid) returns void
language sql security definer set search_path = public as $$
  update public.messages set body = null, image_path = null, deleted_at = now()
  where id = p_message and sender_id = auth.uid() and kind = 'text' and deleted_at is null;
$$;
revoke all on function public.delete_message(uuid) from public, anon;
grant execute on function public.delete_message(uuid) to authenticated;
