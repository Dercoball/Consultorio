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

-- Puesto del médico en la nómina de cada semana (guardia, apoyo u hospitalización)
CREATE TABLE IF NOT EXISTS public.roles_nomina (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    semana DATE NOT NULL,                 -- lunes de la semana
    doctor_name TEXT NOT NULL,
    rol TEXT NOT NULL CHECK (rol IN ('guardia', 'apoyo', 'hospitalizacion')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    UNIQUE (semana, doctor_name)
);

ALTER TABLE public.roles_nomina ENABLE ROW LEVEL SECURITY;
-- Solo en una base nueva: con supabase_usuarios.sql aplicado (tabla perfiles) manda el rol de cada quien
DO $$
BEGIN
    IF to_regclass('public.perfiles') IS NULL AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'roles_nomina' AND policyname = 'Acceso a puestos') THEN
        CREATE POLICY "Acceso a puestos" ON public.roles_nomina FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;
END $$;

-- Tipo de pago "Ayudantía": $800, indicado por la clínica (no viene en el tabulador)
ALTER TABLE public.consultas DROP CONSTRAINT IF EXISTS consultas_tipo_check;
ALTER TABLE public.consultas ADD CONSTRAINT consultas_tipo_check CHECK (tipo IN (
    'general', 'nocturna', 'hospitalizacion', 'cirugia_programada', 'ingreso_programado', 'corta_estancia', 'ayudantia', 'sin_pago'
));
INSERT INTO public.honorarios (tipo, monto) VALUES ('ayudantia', 800)
ON CONFLICT (tipo) DO UPDATE SET monto = EXCLUDED.monto, updated_at = NOW();

-- Los folios se pueden repetir (ver supabase_folio_repetido.sql)
DROP INDEX IF EXISTS public.uq_consultas_folio;

-- Estado del registro: 'pendiente' mientras el paciente sigue en la clínica
-- (aún no se sabe si fue corta estancia u hospitalización), 'terminado' al irse
ALTER TABLE public.consultas
    ADD COLUMN IF NOT EXISTS estado TEXT NOT NULL DEFAULT 'terminado';
ALTER TABLE public.consultas DROP CONSTRAINT IF EXISTS consultas_estado_check;
ALTER TABLE public.consultas ADD CONSTRAINT consultas_estado_check CHECK (estado IN ('pendiente', 'terminado'));
CREATE INDEX IF NOT EXISTS idx_consultas_pendientes ON public.consultas (fecha) WHERE estado = 'pendiente';

-- Edad del paciente para la hoja diaria (en años, o meses con M: "3M")
ALTER TABLE public.consultas
    ADD COLUMN IF NOT EXISTS edad TEXT NOT NULL DEFAULT '';
