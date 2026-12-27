-- ================================================================
-- TABULADOR "HONORARIOS MÉDICO GENERAL 2026 (50 %)" Y TURNOS
-- Clínica Médica El Rosario
--
-- Aplicar en el SQL Editor de Supabase DESPUÉS de supabase_extras.sql.
-- Es idempotente. Sobrescribe los honorarios con los precios del tabulador.
-- ================================================================

-- 1. Consultas: lista de procedimientos y hospitalización por día
ALTER TABLE public.consultas
    ADD COLUMN IF NOT EXISTS procedimientos JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS dias_hospitalizacion INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS monto_dias_hosp NUMERIC(10, 2) NOT NULL DEFAULT 0.00;

ALTER TABLE public.consultas DROP CONSTRAINT IF EXISTS consultas_dias_check;
ALTER TABLE public.consultas ADD CONSTRAINT consultas_dias_check CHECK (dias_hospitalizacion BETWEEN 0 AND 30);

-- 2. Turnos de guardia
CREATE TABLE IF NOT EXISTS public.turnos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fecha DATE NOT NULL,
    doctor_name TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('turno_matutino', 'turno_nocturno', 'turno_24h', 'turno_hosp_24h', 'turno_apoyo')),
    monto NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_turnos_fecha ON public.turnos (fecha);
CREATE INDEX IF NOT EXISTS idx_turnos_doctor ON public.turnos (doctor_name);

ALTER TABLE public.turnos ENABLE ROW LEVEL SECURITY;
-- Solo en una base nueva: con supabase_usuarios.sql aplicado (tabla perfiles) manda el rol de cada quien
DO $$
BEGIN
    IF to_regclass('public.perfiles') IS NULL AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'turnos' AND policyname = 'Acceso a turnos') THEN
        CREATE POLICY "Acceso a turnos" ON public.turnos FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;
END $$;

-- 3. Honorarios: cualquier concepto (tipos, extras, procedimientos, turnos)
ALTER TABLE public.honorarios DROP CONSTRAINT IF EXISTS honorarios_tipo_check;

INSERT INTO public.honorarios (tipo, monto) VALUES
    -- Tipo de pago
    ('general', 125),
    ('nocturna', 150),
    ('corta_estancia', 180),
    ('hospitalizacion', 500),
    ('cirugia_programada', 300),
    ('ingreso_programado', 300),
    -- Extras
    ('punto_sutura', 55),
    ('dia_hospitalizacion', 150),
    -- Procedimientos
    ('proc_reanimacion', 500),
    ('proc_reanimacion_intubacion', 1200),
    ('proc_lavado_oidos_1', 90),
    ('proc_lavado_oidos_2', 140),
    ('proc_retiro_una', 150),
    ('proc_retiro_diu', 250),
    ('proc_lavado_ocular', 125),
    ('proc_sonda_foley', 100),
    ('proc_tapon_nasal', 75),
    ('proc_col_dispositivo', 250),
    ('proc_col_implante', 250),
    ('proc_retiro_implante', 250),
    ('proc_certificado_laboral', 100),
    ('proc_certificado_medico', 75),
    ('proc_paracentesis', 500),
    ('proc_ferula', 350),
    -- Turnos
    ('turno_matutino', 200),
    ('turno_nocturno', 250),
    ('turno_24h', 300),
    ('turno_hosp_24h', 1500),
    ('turno_apoyo', 300)
ON CONFLICT (tipo) DO UPDATE SET monto = EXCLUDED.monto, updated_at = NOW();

-- Conceptos que no vienen en el tabulador: se crean en 0 si no existen
INSERT INTO public.honorarios (tipo, monto) VALUES ('programacion_cirugia', 0)
ON CONFLICT (tipo) DO NOTHING;

-- El concepto "procedimiento" (monto base) quedó reemplazado por la lista del tabulador
DELETE FROM public.honorarios WHERE tipo = 'procedimiento';
