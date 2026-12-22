-- Run this whole file in Supabase: SQL Editor -> New query -> Run.
create extension if not exists pgcrypto with schema extensions;

-- Secret salt for phone hashes. RLS on + no policy = unreadable from the app.
create table app_secrets (key text primary key, value text not null);
alter table app_secrets enable row level security;
insert into app_secrets values ('phone_salt', encode(extensions.gen_random_bytes(16), 'hex'));

-- Shared, anonymous lifetime counters. Never holds a raw phone number.
create table phone_hashes (
  phone_hash text primary key,
  delivered_count int not null default 0,
  returned_count int not null default 0,
  last_returned_at timestamptz,
  distinct_reporters_count int not null default 0
);
alter table phone_hashes enable row level security;  -- no policy: only the functions below touch it

-- Private per seller.
create table orders (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users(id) on delete cascade,
  phone_hash text not null,
  phone_masked text not null,                       -- e.g. 0550 ** ** 12
  wilaya text, commune text,
  amount_dzd int check (amount_dzd >= 0),
  delivery_type text check (delivery_type in ('home', 'stop_desk')),
  note text,
  status text not null default 'pending' check (status in ('pending', 'delivered', 'returned')),
  risk_at_creation text not null default 'new',
  returned_at timestamptz,
  created_at timestamptz not null default now()
);
create index on orders (phone_hash, status);
alter table orders enable row level security;
create policy "sellers read own orders"   on orders for select using (seller_id = auth.uid());
create policy "sellers update own orders" on orders for update using (seller_id = auth.uid());
-- Sellers may only change `status`; inserts go through add_order() so the hash can't be faked.
revoke insert, update, delete on orders from anon, authenticated;
grant update (status) on orders to authenticated;

-- Salted SHA-256 of the 10-digit number. Internal only (the salt is secret, so the
-- tiny 10^8 number space can't be brute-forced from a leaked table).
create function hash_phone(p text) returns text language sql stable security definer
set search_path = public, extensions as $$
  select encode(digest((select value from app_secrets where key = 'phone_salt') || p, 'sha256'), 'hex')
$$;
revoke execute on function hash_phone(text) from public, anon, authenticated;

-- ANTI-GAMING + TIME DECAY. Only returns in the last 90 days count.
-- 'high' needs 2+ returns AND 2+ DISTINCT sellers, so one competitor can't sabotage a buyer.
-- 1+ recent return (e.g. 2 returns from a single seller) is only 'caution'.
create function risk_for(h text) returns json language plpgsql stable security definer
set search_path = public as $$
declare r int; s int; d int; b text;
begin
  select count(*) filter (where status = 'returned' and returned_at > now() - interval '90 days'),
         count(distinct seller_id) filter (where status = 'returned' and returned_at > now() - interval '90 days'),
         count(*) filter (where status = 'delivered')
    into r, s, d from orders where phone_hash = h;
  b := case when r >= 2 and s >= 2 then 'high'
            when r >= 1 then 'caution'
            when d >= 1 then 'reliable'
            else 'new' end;
  return json_build_object('badge', b, 'returns90', r, 'delivered', d);  -- counts only: no sellers, names or addresses
end $$;
revoke execute on function risk_for(text) from public, anon, authenticated;

create function check_risk(p_phone text) returns json language plpgsql stable security definer
set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_phone !~ '^0[567][0-9]{8}$' then raise exception 'invalid phone'; end if;
  return risk_for(hash_phone(p_phone));
end $$;

create function add_order(p_phone text, p_wilaya text default null, p_commune text default null,
  p_amount int default null, p_delivery text default null, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare h text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_phone !~ '^0[567][0-9]{8}$' then raise exception 'invalid phone'; end if;
  h := hash_phone(p_phone);
  insert into orders (seller_id, phone_hash, phone_masked, wilaya, commune, amount_dzd, delivery_type, note, risk_at_creation)
  values (auth.uid(), h, left(p_phone, 4) || ' ** ** ' || right(p_phone, 2),
          p_wilaya, p_commune, p_amount, p_delivery, p_note, risk_for(h)->>'badge');
end $$;
grant execute on function check_risk(text), add_order(text, text, text, int, text, text) to authenticated;

-- Stamp returned_at, then refresh the shared lifetime counters.
create function orders_before_update() returns trigger language plpgsql as $$
begin
  new.returned_at := case when new.status = 'returned' then now() else null end;
  return new;
end $$;
create trigger t_before_update before update of status on orders
  for each row execute function orders_before_update();

create function orders_after_update() returns trigger language plpgsql security definer
set search_path = public as $$
begin
  insert into phone_hashes (phone_hash, delivered_count, returned_count, last_returned_at, distinct_reporters_count)
  select new.phone_hash,
         count(*) filter (where status = 'delivered'), count(*) filter (where status = 'returned'),
         max(returned_at), count(distinct seller_id) filter (where status in ('delivered', 'returned'))
  from orders where phone_hash = new.phone_hash
  on conflict (phone_hash) do update set delivered_count = excluded.delivered_count,
    returned_count = excluded.returned_count, last_returned_at = excluded.last_returned_at,
    distinct_reporters_count = excluded.distinct_reporters_count;
  return null;
end $$;
create trigger t_after_update after update of status on orders
  for each row execute function orders_after_update();
