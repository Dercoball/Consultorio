-- ================================================================
-- QUITAR UN REGISTRO DE LA HOJA DIARIA
-- Clínica Médica El Rosario
--
-- en_hoja = false: el registro no sale en la hoja diaria (vista, impresión
-- ni Excel) pero sigue en la nómina. Sirve, por ejemplo, para la programación
-- de cirugía de un paciente que ya estaba ingresado y ya aparece en la hoja.
-- Aplicar después de supabase_sin_pago.sql. Es idempotente.
-- ================================================================

ALTER TABLE public.consultas
    ADD COLUMN IF NOT EXISTS en_hoja BOOLEAN NOT NULL DEFAULT TRUE;
