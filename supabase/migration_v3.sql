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
