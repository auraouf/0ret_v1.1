-- ============================================================================
-- Retour Check: COMPLETE database setup. Paste this whole file once in Supabase:
-- SQL Editor -> New query -> paste -> Run.  Run it ONCE on a fresh project.
-- ============================================================================

-- ---------------------------------------------------------------- schema.sql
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

-- ---------------------------------------------------------------- migration_v2.sql
-- Run AFTER schema.sql (in a new project run schema.sql first, then this file).
alter table orders drop column note;
alter table orders add column customer_name text not null default '',
  add column phone text,                                   -- private to the seller (RLS), lets them call/WhatsApp
  add column shipping_fee_dzd int check (shipping_fee_dzd >= 0),
  add column tracking_code text;
alter table orders drop constraint orders_status_check;
alter table orders add constraint orders_status_check check (status in ('pending', 'delivered', 'returned', 'cancelled'));

drop function add_order(text, text, text, int, text, text);
create function add_order(p_phone text, p_name text, p_wilaya text default null, p_commune text default null,
  p_amount int default null, p_fee int default null, p_delivery text default null, p_tracking text default null)
returns void language plpgsql security definer set search_path = public as $$
declare h text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_phone !~ '^0[567][0-9]{8}$' then raise exception 'invalid phone'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'name required'; end if;
  h := hash_phone(p_phone);
  insert into orders (seller_id, phone, phone_hash, phone_masked, customer_name, wilaya, commune, amount_dzd,
                      shipping_fee_dzd, delivery_type, tracking_code, risk_at_creation)
  values (auth.uid(), p_phone, h, left(p_phone, 4) || ' ** ** ' || right(p_phone, 2), trim(p_name), p_wilaya, p_commune,
          p_amount, p_fee, p_delivery, p_tracking, risk_for(h)->>'badge');
end $$;

create function update_order(p_id uuid, p_phone text, p_name text, p_wilaya text default null, p_commune text default null,
  p_amount int default null, p_fee int default null, p_delivery text default null, p_tracking text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_phone !~ '^0[567][0-9]{8}$' then raise exception 'invalid phone'; end if;
  update orders set phone = p_phone, phone_hash = hash_phone(p_phone),
         phone_masked = left(p_phone, 4) || ' ** ** ' || right(p_phone, 2), customer_name = trim(p_name),
         wilaya = p_wilaya, commune = p_commune, amount_dzd = p_amount, shipping_fee_dzd = p_fee,
         delivery_type = p_delivery, tracking_code = p_tracking
  where id = p_id and seller_id = auth.uid();
end $$;

create function delete_order(p_id uuid) returns void language sql security definer set search_path = public as $$
  delete from orders where id = p_id and seller_id = auth.uid();
$$;
grant execute on function add_order(text, text, text, text, int, int, text, text),
  update_order(uuid, text, text, text, text, int, int, text, text), delete_order(uuid) to authenticated;

-- ---------------------------------------------------------------- migration_v3.sql
-- Run after migration_v2.sql. Adds the carrier used for tracking.
alter table orders add column carrier text;

drop function add_order(text, text, text, text, int, int, text, text);
drop function update_order(uuid, text, text, text, text, int, int, text, text);

create function add_order(p_phone text, p_name text, p_wilaya text default null, p_commune text default null,
  p_amount int default null, p_fee int default null, p_delivery text default null, p_tracking text default null,
  p_carrier text default null)
returns void language plpgsql security definer set search_path = public as $$
declare h text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_phone !~ '^0[567][0-9]{8}$' then raise exception 'invalid phone'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'name required'; end if;
  h := hash_phone(p_phone);
  insert into orders (seller_id, phone, phone_hash, phone_masked, customer_name, wilaya, commune, amount_dzd,
                      shipping_fee_dzd, delivery_type, tracking_code, carrier, risk_at_creation)
  values (auth.uid(), p_phone, h, left(p_phone, 4) || ' ** ** ' || right(p_phone, 2), trim(p_name), p_wilaya, p_commune,
          p_amount, p_fee, p_delivery, p_tracking, p_carrier, risk_for(h)->>'badge');
end $$;

create function update_order(p_id uuid, p_phone text, p_name text, p_wilaya text default null, p_commune text default null,
  p_amount int default null, p_fee int default null, p_delivery text default null, p_tracking text default null,
  p_carrier text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_phone !~ '^0[567][0-9]{8}$' then raise exception 'invalid phone'; end if;
  update orders set phone = p_phone, phone_hash = hash_phone(p_phone),
         phone_masked = left(p_phone, 4) || ' ** ** ' || right(p_phone, 2), customer_name = trim(p_name),
         wilaya = p_wilaya, commune = p_commune, amount_dzd = p_amount, shipping_fee_dzd = p_fee,
         delivery_type = p_delivery, tracking_code = p_tracking, carrier = p_carrier
  where id = p_id and seller_id = auth.uid();
end $$;
grant execute on function add_order(text, text, text, text, int, int, text, text, text),
  update_order(uuid, text, text, text, text, int, int, text, text, text) to authenticated;

-- ---------------------------------------------------------------- migration_v4.sql
-- Run after migration_v3.sql. Customers are now recognised by phone OR social account
-- (or name + wilaya + commune). Everything shared is a salted hash; handles stay private per seller.
alter table orders add column social_platform text, add column social_handle text,
                   add column social_hash text, add column name_hash text;
create index on orders (social_hash);
create index on orders (name_hash);

drop function risk_for(text);
drop function check_risk(text);
drop function add_order(text, text, text, text, int, int, text, text, text);
drop function update_order(uuid, text, text, text, text, int, int, text, text, text);

-- Hash helper: returns null for empty input. Prefix keeps phone / social / name hashes apart.
create function hash_key(p_prefix text, p_val text) returns text language sql stable security definer
set search_path = public as $$ select case when coalesce(p_val, '') = '' then null else hash_phone(p_prefix || p_val) end $$;
revoke execute on function hash_key(text, text) from public, anon, authenticated;

-- Same 90-day + 2-distinct-sellers rule, now matching ANY of the three identifiers.
create function risk_for(hp text, hs text, hn text) returns json language plpgsql stable security definer
set search_path = public as $$
declare r int; s int; d int; b text;
begin
  select count(*) filter (where status = 'returned' and returned_at > now() - interval '90 days'),
         count(distinct seller_id) filter (where status = 'returned' and returned_at > now() - interval '90 days'),
         count(*) filter (where status = 'delivered')
    into r, s, d from orders
   where (hp is not null and phone_hash = hp) or (hs is not null and social_hash = hs) or (hn is not null and name_hash = hn);
  b := case when r >= 2 and s >= 2 then 'high' when r >= 1 then 'caution' when d >= 1 then 'reliable' else 'new' end;
  return json_build_object('badge', b, 'returns90', r, 'delivered', d);
end $$;
revoke execute on function risk_for(text, text, text) from public, anon, authenticated;

create function check_risk(p_phone text default null, p_social text default null, p_namekey text default null)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_phone is not null and p_phone !~ '^0[567][0-9]{8}$' then raise exception 'invalid phone'; end if;
  return risk_for(hash_key('', p_phone), hash_key('s:', p_social), hash_key('n:', p_namekey));
end $$;

create function add_order(p_phone text, p_name text, p_wilaya text default null, p_commune text default null,
  p_amount int default null, p_fee int default null, p_delivery text default null, p_tracking text default null,
  p_carrier text default null, p_platform text default null, p_handle text default null,
  p_social text default null, p_namekey text default null)
returns void language plpgsql security definer set search_path = public as $$
declare hp text; hs text; hn text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_phone !~ '^0[567][0-9]{8}$' then raise exception 'invalid phone'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'name required'; end if;
  hp := hash_key('', p_phone); hs := hash_key('s:', p_social); hn := hash_key('n:', p_namekey);
  insert into orders (seller_id, phone, phone_hash, phone_masked, customer_name, wilaya, commune, amount_dzd, shipping_fee_dzd,
                      delivery_type, tracking_code, carrier, social_platform, social_handle, social_hash, name_hash, risk_at_creation)
  values (auth.uid(), p_phone, hp, left(p_phone, 4) || ' ** ** ' || right(p_phone, 2), trim(p_name), p_wilaya, p_commune,
          p_amount, p_fee, p_delivery, p_tracking, p_carrier, p_platform, p_handle, hs, hn, risk_for(hp, hs, hn)->>'badge');
end $$;

create function update_order(p_id uuid, p_phone text, p_name text, p_wilaya text default null, p_commune text default null,
  p_amount int default null, p_fee int default null, p_delivery text default null, p_tracking text default null,
  p_carrier text default null, p_platform text default null, p_handle text default null,
  p_social text default null, p_namekey text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_phone !~ '^0[567][0-9]{8}$' then raise exception 'invalid phone'; end if;
  update orders set phone = p_phone, phone_hash = hash_key('', p_phone),
         phone_masked = left(p_phone, 4) || ' ** ** ' || right(p_phone, 2), customer_name = trim(p_name),
         wilaya = p_wilaya, commune = p_commune, amount_dzd = p_amount, shipping_fee_dzd = p_fee, delivery_type = p_delivery,
         tracking_code = p_tracking, carrier = p_carrier, social_platform = p_platform, social_handle = p_handle,
         social_hash = hash_key('s:', p_social), name_hash = hash_key('n:', p_namekey)
  where id = p_id and seller_id = auth.uid();
end $$;
grant execute on function check_risk(text, text, text),
  add_order(text, text, text, text, int, int, text, text, text, text, text, text, text),
  update_order(uuid, text, text, text, text, int, int, text, text, text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------- migration_v5.sql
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

-- ---------------------------------------------------------------- migration_v6.sql
-- Run after migration_v5.sql. Remembers that an order was confirmed by call, even after it is delivered/returned,
-- so Analytics can compare the return rate of confirmed vs unconfirmed orders.
alter table orders add column confirmed boolean not null default false;
grant update (status, return_reason, confirmed) on orders to authenticated;

-- ---------------------------------------------------------------- migration_v7.sql
-- Run after migration_v6.sql. Per-seller courier keys (encrypted by the app) + "delete my account".
create table courier_credentials (
  seller_id uuid not null references auth.users(id) on delete cascade,
  carrier text not null,
  credentials_enc text not null,            -- AES-256-GCM ciphertext made by the server; useless without CREDENTIALS_KEY
  updated_at timestamptz not null default now(),
  primary key (seller_id, carrier)
);
alter table courier_credentials enable row level security;   -- no policy: only the server (service role) can read/write
revoke all on courier_credentials from anon, authenticated;

-- Deletes the caller's account; orders and courier keys disappear with it (ON DELETE CASCADE).
create function delete_my_account() returns void language plpgsql security definer
set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from lookup_log where seller_id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;

-- ---------------------------------------------------------------- final permissions (safe to repeat)
grant usage on schema public to authenticated;
grant select on orders to authenticated;   -- rows are still limited to the seller's own by RLS
