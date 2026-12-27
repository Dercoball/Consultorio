-- ================================================================
-- MIGRACIÓN: NÓMINA DE MÉDICOS (corte semanal desde recepción)
-- Clínica Médica El Rosario
--
-- Aplicar UNA vez en el SQL Editor de Supabase sobre la base existente.
-- Es idempotente: se puede volver a correr sin duplicar nada.
-- ================================================================

-- 1. Honorario fijo que recibe el médico por cada servicio del tarifario
ALTER TABLE public.services
    ADD COLUMN IF NOT EXISTS doctor_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00;

-- 2. Honorario congelado en cada admisión (si cambia el tarifario,
--    las semanas ya cerradas no cambian)
ALTER TABLE public.appointments
    ADD COLUMN IF NOT EXISTS doctor_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00;

-- 3. Catálogo de médicos. La nómina agrupa por nombre, por eso es único.
CREATE TABLE IF NOT EXISTS public.doctors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name TEXT UNIQUE NOT NULL,
    specialty TEXT NOT NULL DEFAULT 'Medicina General',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_appointments_doctor ON public.appointments(doctor_name);

-- 4. Seguridad: mismo esquema de políticas que el resto de las tablas.
--    OJO: hoy las políticas permiten acceso al rol anon; ver nota en README.
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;

-- Solo en una base nueva: con supabase_usuarios.sql aplicado (tabla perfiles) manda el rol de cada quien
DO $$
BEGIN
    IF to_regclass('public.perfiles') IS NULL AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'doctors' AND policyname = 'Acceso a médicos anon') THEN
        CREATE POLICY "Acceso a médicos anon" ON public.doctors FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;
    IF to_regclass('public.perfiles') IS NULL AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'doctors' AND policyname = 'Acceso a médicos autenticados') THEN
        CREATE POLICY "Acceso a médicos autenticados" ON public.doctors FOR ALL TO authenticated USING (true) WITH CHECK (true);
    END IF;
END $$;

-- 5. Médicos iniciales (de medicaelrosario.com). Ajusten la lista a su plantilla real.
INSERT INTO public.doctors (full_name, specialty) VALUES
('Dr. Ernesto Javier Palma Ramírez', 'Cirugía General'),
('Dr. Arturo Ramírez Munguía', 'Cirugía General'),
('Dr. Alejandro Urban Baeza', 'Cirugía de Columna y Ortopedia'),
('Dr. César Domingo Iñiguez Anaya', 'Ortopedia y Traumatología'),
('Dra. María Elena Cernas Romero', 'Cardiología'),
('Dra. Yadira Verdi Flores', 'Ginecología'),
('Dr. H. Jorge López Victoria', 'Medicina Interna'),
('Dr. Alejandro Ayala Berra', 'Pediatría'),
('Dr. Adrián Díaz Vega', 'Urología'),
('Dra. Gardenia Melo Lua', 'Angiología'),
('Dra. Natziely López López', 'Medicina Familiar y Gerontología')
ON CONFLICT (full_name) DO NOTHING;

-- 6. Médicos que ya aparecen en admisiones registradas pero no en el catálogo
INSERT INTO public.doctors (full_name, specialty)
SELECT DISTINCT ON (doctor_name) doctor_name, specialty
FROM public.appointments
ORDER BY doctor_name, created_at DESC
ON CONFLICT (full_name) DO NOTHING;
