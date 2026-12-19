-- LOCAL-ONLY minimal stand-in for the four pgTAP functions our tests use (plan, ok, is, finish).
-- Real runs (`supabase test db`, CI) use the real pgTAP extension; this shim exists only so the same test files
-- can be executed on a plain Postgres where pgTAP isn't installed. It is NOT a substitute for the real thing.
create schema if not exists tap_shim;
create table if not exists tap_shim.state (n int not null default 0, failed int not null default 0, planned int);
truncate tap_shim.state; insert into tap_shim.state values (0, 0, null);
create or replace function plan(p int) returns text language plpgsql as $$
begin update tap_shim.state set planned = p; return '1..' || p; end $$;
create or replace function ok(c boolean, d text default '') returns text language plpgsql as $$
declare r text;
begin
  update tap_shim.state set n = n + 1, failed = failed + (case when coalesce(c,false) then 0 else 1 end);
  r := (case when coalesce(c,false) then 'ok ' else 'not ok ' end) || (select n from tap_shim.state) || ' - ' || d;
  raise notice '%', r; return r; end $$;
create or replace function is(a anyelement, b anyelement, d text default '') returns text language plpgsql as $$
begin
  if a is not distinct from b then return ok(true, d); end if;
  raise notice '#   have: %  want: %', a, b; return ok(false, d); end $$;
create or replace function finish() returns text language plpgsql as $$
declare s tap_shim.state;
begin select * into s from tap_shim.state;
  if s.failed > 0 then raise exception 'FAILED % of % tests', s.failed, s.n; end if;
  if s.planned is distinct from s.n then raise exception 'planned % but ran %', s.planned, s.n; end if;
  return 'all ' || s.n || ' passed'; end $$;
grant usage on schema tap_shim to public; grant all on tap_shim.state to public;
grant execute on function plan(int), ok(boolean, text), is(anyelement, anyelement, text), finish() to public;
