-- ================================================================
-- TIPO DE PAGO "SIN TIPO DE PAGO" (solo extras)
-- Clínica Médica El Rosario
--
-- Registro que no paga consulta ni ingreso, solo sus extras: por ejemplo,
-- la programación de cirugía que detectó el médico en un paciente que ya
-- estaba ingresado. Aplicar después de supabase_hoja_diaria.sql. Es idempotente.
-- ================================================================

ALTER TABLE public.consultas DROP CONSTRAINT IF EXISTS consultas_tipo_check;
ALTER TABLE public.consultas ADD CONSTRAINT consultas_tipo_check CHECK (tipo IN (
    'general', 'nocturna', 'hospitalizacion', 'cirugia_programada', 'ingreso_programado', 'corta_estancia', 'ayudantia', 'sin_pago'
));
