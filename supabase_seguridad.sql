-- ================================================================
-- OBSOLETO: reemplazado por supabase_usuarios.sql (roles por usuario).
-- NO lo vuelvas a correr: daría a recepción y a los médicos acceso
-- total a todas las tablas.
-- ================================================================
-- SEGURIDAD: SOLO PERSONAL CON SESIÓN INICIADA
-- Clínica Médica El Rosario
--
-- Hasta ahora las políticas RLS daban acceso total al rol "anon": como la
-- llave anon va dentro de la app web, cualquiera que la extrajera podía
-- leer y modificar consultas, honorarios, turnos y expedientes.
--
-- Esta migración quita todo acceso a "anon" y deja solo a usuarios
-- autenticados (Supabase Auth).
--
-- ANTES DE APLICARLA:
--   1. Crea las cuentas del personal en Supabase > Authentication > Users
--      (correo y contraseña de cada persona de recepción/administración).
--   2. Verifica que pueden entrar en la app con su correo.
-- Después de aplicarla, la app solo funciona con sesión iniciada.
-- Es idempotente.
-- ================================================================

DO $$
DECLARE
    t TEXT;
    pol RECORD;
    tablas TEXT[] := ARRAY['services', 'patients', 'appointments', 'doctors', 'consultas', 'honorarios', 'turnos', 'ajustes_nomina', 'roles_nomina'];
BEGIN
    IF to_regclass('public.perfiles') IS NOT NULL THEN
        RAISE EXCEPTION 'No se aplicó: ya existe supabase_usuarios.sql (roles por usuario) y este archivo daría acceso total a todos';
    END IF;
    FOREACH t IN ARRAY tablas LOOP
        IF to_regclass('public.' || t) IS NULL THEN
            CONTINUE;
        END IF;

        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

        -- Quitar todas las políticas que incluyan al rol anon (o a public)
        FOR pol IN
            SELECT policyname FROM pg_policies
            WHERE schemaname = 'public' AND tablename = t
              AND ('anon' = ANY (roles) OR 'public' = ANY (roles))
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, t);
        END LOOP;

        -- Una sola política para el personal autenticado
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'public' AND tablename = t AND policyname = 'Personal autenticado'
        ) THEN
            EXECUTE format(
                'CREATE POLICY "Personal autenticado" ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)',
                t
            );
        END IF;
    END LOOP;
END $$;

-- Comprobación: no debe quedar ninguna política para anon
SELECT tablename, policyname, roles
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
