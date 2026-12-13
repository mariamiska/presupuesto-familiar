-- Estas tres columnas existían en Supabase pero nunca habían quedado en el repo.
-- Sin ellas, levantar la base desde cero deja la app a medias.
alter table gastos add column if not exists cuota_actual int;
alter table gastos add column if not exists cuotas_total int;
alter table gastos add column if not exists fecha_vencimiento date;
