-- ================================================================
-- AJUSTES AL TOTAL DE LA NÓMINA
-- Clínica Médica El Rosario
--
-- Cuando recepción edita el TOTAL de la nómina de un médico, se guarda
-- la diferencia contra lo calculado (con su motivo). Un ajuste por
-- médico y semana. Aplicar después de supabase_tabulador.sql.
-- Es idempotente.
-- ================================================================

CREATE TABLE IF NOT EXISTS public.ajustes_nomina (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    semana DATE NOT NULL,                 -- lunes de la semana
    doctor_name TEXT NOT NULL,
    monto NUMERIC(10, 2) NOT NULL,        -- total editado − total calculado (puede ser negativo)
    motivo TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    UNIQUE (semana, doctor_name)
);

ALTER TABLE public.ajustes_nomina ENABLE ROW LEVEL SECURITY;
-- Solo en una base nueva: con supabase_usuarios.sql aplicado (tabla perfiles) manda el rol de cada quien
DO $$
BEGIN
    IF to_regclass('public.perfiles') IS NULL AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'ajustes_nomina' AND policyname = 'Acceso a ajustes') THEN
        CREATE POLICY "Acceso a ajustes" ON public.ajustes_nomina FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;
END $$;
