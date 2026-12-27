-- ================================================================
-- CAPTURA DE CONSULTAS PARA NÓMINA DE MÉDICOS
-- Clínica Médica El Rosario
--
-- Aplicar en el SQL Editor de Supabase DESPUÉS de supabase_nomina.sql
-- (que crea el catálogo de médicos). Es idempotente.
-- ================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Consultas capturadas en recepción
CREATE TABLE IF NOT EXISTS public.consultas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    folio TEXT NOT NULL,
    fecha DATE NOT NULL,
    hora TIME NOT NULL,                       -- hora de captura; define el tipo
    paciente TEXT NOT NULL,
    doctor_name TEXT NOT NULL,                -- nombre del catálogo de médicos
    tipo TEXT NOT NULL CHECK (tipo IN ('general', 'nocturna')),
    honorario NUMERIC(10, 2) NOT NULL DEFAULT 0.00,  -- congelado al capturar
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- El folio se puede repetir; el índice solo agiliza las búsquedas
CREATE INDEX IF NOT EXISTS idx_consultas_folio ON public.consultas (LOWER(folio));
CREATE INDEX IF NOT EXISTS idx_consultas_fecha ON public.consultas (fecha);
CREATE INDEX IF NOT EXISTS idx_consultas_doctor ON public.consultas (doctor_name);

-- 2. Honorario por tipo de consulta (igual para todos los médicos)
CREATE TABLE IF NOT EXISTS public.honorarios (
    tipo TEXT PRIMARY KEY CHECK (tipo IN ('general', 'nocturna')),
    monto NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Montos iniciales en $0: captúrenlos en Nómina > Honorarios
INSERT INTO public.honorarios (tipo, monto) VALUES ('general', 0), ('nocturna', 0)
ON CONFLICT (tipo) DO NOTHING;

-- 3. Seguridad: mismo esquema que el resto de las tablas.
--    OJO: permite acceso al rol anon; ver nota de seguridad pendiente.
ALTER TABLE public.consultas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.honorarios ENABLE ROW LEVEL SECURITY;

-- Solo en una base nueva: con supabase_usuarios.sql aplicado (tabla perfiles) manda el rol de cada quien
DO $$
BEGIN
    IF to_regclass('public.perfiles') IS NULL AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'consultas' AND policyname = 'Acceso a consultas') THEN
        CREATE POLICY "Acceso a consultas" ON public.consultas FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;
    IF to_regclass('public.perfiles') IS NULL AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'honorarios' AND policyname = 'Acceso a honorarios') THEN
        CREATE POLICY "Acceso a honorarios" ON public.honorarios FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;
END $$;
