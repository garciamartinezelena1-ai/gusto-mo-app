-- Tell the reviewed person when a review is posted (stars + item title; link to their public profile).
create or replace function public.notify_new_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  select title into t from public.listings where id = new.listing_id;
  perform public._notify(new.subject_user_id, 'new_review', 'new_review',
    repeat('★', new.stars) || repeat('☆', 5 - new.stars) || ' · ' || coalesce(left(t, 60), ''), '/u/' || new.subject_user_id, 0::smallint);
  return new;
end $$;
revoke execute on function public.notify_new_review() from public, anon, authenticated;
drop trigger if exists reviews_notify on public.reviews;
create trigger reviews_notify after insert on public.reviews for each row execute function public.notify_new_review();
