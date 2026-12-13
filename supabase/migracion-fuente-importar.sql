-- 'importar' se usa desde la pantalla de importación pero faltaba en el check.
alter table gastos drop constraint if exists gastos_fuente_check;
alter table gastos add constraint gastos_fuente_check
  check (fuente in ('manual', 'whatsapp', 'ocr', 'email', 'importar', 'extracto'));
