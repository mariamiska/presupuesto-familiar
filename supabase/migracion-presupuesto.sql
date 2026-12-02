-- Gastos "aprox": son un techo mensual, no un monto fijo.
-- Los gastos reales de la misma categoría y persona se descuentan de ese techo.
alter table gastos add column if not exists es_presupuesto boolean not null default false;
comment on column gastos.es_presupuesto is 'true = es un tope estimado (ej. Combustible Aprox); los gastos reales de su categoría+persona lo consumen.';

-- Marcar los que ya existen
update gastos set es_presupuesto = true
 where es_presupuesto = false
   and (descripcion ilike '%aprox%' or descripcion = 'Súper');
