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
