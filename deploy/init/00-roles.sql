-- Roles que PostgREST espera, los mismos nombres que usa Supabase.
-- La clave de authenticator se reemplaza al generar el .env (ver deploy/README.md).
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role authenticator login noinherit password 'CAMBIAR';
grant anon, authenticated, service_role to authenticator;

grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant all on sequences to service_role;
