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
