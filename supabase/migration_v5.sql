-- Run after migration_v4.sql.
-- Adds: "confirmed" status, return reasons, status date (for cash-flow charts), daily lookup limit.
alter table orders add column status_at timestamptz not null default now(),
                   add column return_reason text check (return_reason in ('refused', 'unreachable', 'other'));
alter table orders drop constraint orders_status_check;
alter table orders add constraint orders_status_check
  check (status in ('pending', 'confirmed', 'delivered', 'returned', 'cancelled'));
revoke update on orders from authenticated;
grant update (status, return_reason) on orders to authenticated;

create or replace function orders_before_update() returns trigger language plpgsql as $$
begin
  new.returned_at := case when new.status = 'returned' then now() else null end;
  new.status_at := now();
  return new;
end $$;

-- Anti-scraping: each seller can run at most 500 lookups per 24 h.
create table lookup_log (seller_id uuid not null, at timestamptz not null default now());
create index on lookup_log (seller_id, at);
alter table lookup_log enable row level security;   -- no policy: only the function below touches it

create or replace function check_risk(p_phone text default null, p_social text default null, p_namekey text default null)
returns json language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_phone is not null and p_phone !~ '^0[567][0-9]{8}$' then raise exception 'invalid phone'; end if;
  delete from lookup_log where seller_id = auth.uid() and at < now() - interval '2 days';
  if (select count(*) from lookup_log where seller_id = auth.uid() and at > now() - interval '24 hours') >= 500 then
    raise exception 'daily lookup limit reached';
  end if;
  insert into lookup_log (seller_id) values (auth.uid());
  return risk_for(hash_key('', p_phone), hash_key('s:', p_social), hash_key('n:', p_namekey));
end $$;
