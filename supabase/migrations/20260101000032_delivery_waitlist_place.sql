-- Gusto Mo · 0032 delivery waitlist: remember the area of the person who joined (optional, shown only to them and the team).
alter table public.delivery_waitlist add column if not exists place text check (place is null or char_length(place) <= 120);
