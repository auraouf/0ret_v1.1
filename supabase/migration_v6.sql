-- Run after migration_v5.sql. Remembers that an order was confirmed by call, even after it is delivered/returned,
-- so Analytics can compare the return rate of confirmed vs unconfirmed orders.
alter table orders add column confirmed boolean not null default false;
grant update (status, return_reason, confirmed) on orders to authenticated;
