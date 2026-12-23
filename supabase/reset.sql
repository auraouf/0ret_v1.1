-- ============================================================================
-- RESET: deletes the Retour Check tables and functions so setup_all.sql can run again.
-- WARNING: this ERASES all orders, courier keys and lookup history in this project.
-- Only use it while testing (no real sellers yet). Then run setup_all.sql.
-- Your login accounts (Authentication -> Users) are NOT touched.
-- ============================================================================
drop table if exists courier_credentials, lookup_log, orders, phone_hashes, app_secrets cascade;

do $$
declare r record;
begin
  -- drop every function we created in the public schema (skips anything installed by an extension)
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute 'drop function if exists ' || r.sig || ' cascade';
  end loop;
end $$;
