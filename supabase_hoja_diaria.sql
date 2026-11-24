-- ================================================================
-- SEXO, DIAGNÓSTICO Y GUARDIA DEL TURNO
-- Clínica Médica El Rosario
--
-- Agrega a las consultas el sexo del paciente (M/F) y el diagnóstico,
-- que se ven en la Hoja diaria, y a los turnos el tipo de guardia
-- (necesario para el médico de apoyo, que cubre matutino, nocturno o 24 h).
-- Aplicar después de supabase_ajustes.sql. Es idempotente.
-- ================================================================

ALTER TABLE public.consultas
    ADD COLUMN IF NOT EXISTS sexo TEXT,
    ADD COLUMN IF NOT EXISTS diagnostico TEXT NOT NULL DEFAULT '';

ALTER TABLE public.consultas DROP CONSTRAINT IF EXISTS consultas_sexo_check;
ALTER TABLE public.consultas ADD CONSTRAINT consultas_sexo_check CHECK (sexo IS NULL OR sexo IN ('M', 'F'));

ALTER TABLE public.turnos
    ADD COLUMN IF NOT EXISTS guardia TEXT;

ALTER TABLE public.turnos DROP CONSTRAINT IF EXISTS turnos_guardia_check;
ALTER TABLE public.turnos ADD CONSTRAINT turnos_guardia_check CHECK (guardia IS NULL OR guardia IN ('MATUTINO', 'NOCTURNO', '24 HRS'));
