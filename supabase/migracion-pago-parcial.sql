-- Un pago puede hacerse en partes (combustible, súper, un pago a cuenta de una tarjeta).
-- pagado_monto guarda cuánto se lleva pagado; pagado queda true cuando cubre el total.
alter table gastos add column if not exists pagado_monto bigint not null default 0;
comment on column gastos.pagado_monto is 'Cuánto se pagó de este gasto. 0 = nada, = monto cuando está saldado.';

-- Los que ya estaban marcados como pagados cuentan como pagados por completo
update gastos set pagado_monto = monto where pagado = true and pagado_monto = 0;
