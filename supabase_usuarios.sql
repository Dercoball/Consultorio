-- ================================================================
-- USUARIOS, ROLES Y SEGURIDAD POR FILA
-- Clínica Médica El Rosario
--
-- Cada cuenta de Supabase Auth tiene un perfil con su rol:
--   admin      todo: captura, nómina, hoja diaria, turnos, honorarios
--   recepcion  solo captura (consultas de cualquier médico)
--   medico     captura sus propias consultas y turnos; LEE su nómina y hoja diaria
--
-- El filtro por médico lo hace la base (RLS), no solo la pantalla:
-- un médico no puede leer los folios de otro aunque use la API.
--
-- Reemplaza a supabase_seguridad.sql (quita todo acceso al rol anon).
-- Aplicar después de supabase_medicos.sql. Es idempotente.
-- ================================================================

-- 1. Perfiles
CREATE TABLE IF NOT EXISTS public.perfiles (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    usuario TEXT UNIQUE NOT NULL,
    nombre TEXT NOT NULL,
    rol TEXT NOT NULL CHECK (rol IN ('admin', 'recepcion', 'medico')),
    doctor_name TEXT REFERENCES public.doctors(full_name) ON UPDATE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    CONSTRAINT perfiles_medico_check CHECK (rol <> 'medico' OR doctor_name IS NOT NULL)
);

-- 2. Rol y médico de quien hace la consulta (SECURITY DEFINER para no
--    depender de las políticas de perfiles dentro de otras políticas)
CREATE OR REPLACE FUNCTION public.mi_rol()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT rol FROM public.perfiles WHERE user_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.mi_medico()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT doctor_name FROM public.perfiles WHERE user_id = auth.uid()
$$;

REVOKE ALL ON FUNCTION public.mi_rol() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mi_medico() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mi_rol() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mi_medico() TO authenticated;

-- 3. Quitar todas las políticas anteriores (incluidas las de anon)
DO $$
DECLARE
    t TEXT;
    pol RECORD;
    tablas TEXT[] := ARRAY['perfiles', 'services', 'patients', 'appointments', 'doctors', 'consultas',
                           'honorarios', 'turnos', 'ajustes_nomina', 'roles_nomina'];
BEGIN
    FOREACH t IN ARRAY tablas LOOP
        IF to_regclass('public.' || t) IS NULL THEN
            CONTINUE;
        END IF;
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, t);
        END LOOP;
    END LOOP;
END $$;

-- 4. Políticas nuevas

-- Perfiles: cada quien ve el suyo; administración ve todos. Se editan desde el SQL Editor.
CREATE POLICY "Ver mi perfil" ON public.perfiles FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR (SELECT public.mi_rol()) = 'admin');

-- Catálogos: todos los que tienen sesión los leen; solo administración los cambia
CREATE POLICY "Leer médicos" ON public.doctors FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin médicos" ON public.doctors FOR ALL TO authenticated
    USING ((SELECT public.mi_rol()) = 'admin') WITH CHECK ((SELECT public.mi_rol()) = 'admin');

CREATE POLICY "Leer honorarios" ON public.honorarios FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin honorarios" ON public.honorarios FOR ALL TO authenticated
    USING ((SELECT public.mi_rol()) = 'admin') WITH CHECK ((SELECT public.mi_rol()) = 'admin');

-- Consultas: recepción y administración capturan para cualquier médico;
-- el médico captura, corrige y ve solo las que van a su nombre
CREATE POLICY "Captura de consultas" ON public.consultas FOR ALL TO authenticated
    USING ((SELECT public.mi_rol()) IN ('admin', 'recepcion'))
    WITH CHECK ((SELECT public.mi_rol()) IN ('admin', 'recepcion'));
CREATE POLICY "Médico captura las suyas" ON public.consultas FOR ALL TO authenticated
    USING ((SELECT public.mi_rol()) = 'medico' AND doctor_name = (SELECT public.mi_medico()))
    WITH CHECK ((SELECT public.mi_rol()) = 'medico' AND doctor_name = (SELECT public.mi_medico()));

-- Nómina (turnos, ajustes, puestos): administración; el médico solo lee lo suyo
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['turnos', 'ajustes_nomina', 'roles_nomina'] LOOP
        EXECUTE format(
            'CREATE POLICY "Admin nómina" ON public.%I FOR ALL TO authenticated
                USING ((SELECT public.mi_rol()) = ''admin'') WITH CHECK ((SELECT public.mi_rol()) = ''admin'')', t);
        EXECUTE format(
            'CREATE POLICY "Médico lee lo suyo" ON public.%I FOR SELECT TO authenticated
                USING ((SELECT public.mi_rol()) = ''medico'' AND doctor_name = (SELECT public.mi_medico()))', t);
    END LOOP;
END $$;

-- El médico registra, corrige y borra sus propios turnos trabajados
CREATE POLICY "Médico registra sus turnos" ON public.turnos FOR ALL TO authenticated
    USING ((SELECT public.mi_rol()) = 'medico' AND doctor_name = (SELECT public.mi_medico()))
    WITH CHECK ((SELECT public.mi_rol()) = 'medico' AND doctor_name = (SELECT public.mi_medico()));

-- Tablas del esquema original (tarifario, pacientes, admisiones): solo administración
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['services', 'patients', 'appointments'] LOOP
        EXECUTE format(
            'CREATE POLICY "Admin" ON public.%I FOR ALL TO authenticated
                USING ((SELECT public.mi_rol()) = ''admin'') WITH CHECK ((SELECT public.mi_rol()) = ''admin'')', t);
    END LOOP;
END $$;

-- 5. Alta o actualización de una cuenta. Solo se puede usar desde el SQL Editor
--    (no está expuesta a la app). El usuario entra con "usuario" o con
--    "usuario@elrosario.local"; la app completa el dominio.
--    Ejemplo:
--      SELECT public.crear_usuario_app('recepcion2', 'clave-segura', 'Recepción tarde', 'recepcion', NULL);
--      SELECT public.crear_usuario_app('ana.perez', 'clave-segura', 'Ana Pérez', 'medico', 'Ana Pérez Ortiz');
CREATE OR REPLACE FUNCTION public.crear_usuario_app(
    p_usuario TEXT, p_password TEXT, p_nombre TEXT, p_rol TEXT, p_doctor TEXT DEFAULT NULL
) RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
    v_email TEXT := lower(trim(p_usuario)) || '@elrosario.local';
    v_id UUID;
BEGIN
    IF length(p_password) < 6 THEN
        RAISE EXCEPTION 'La contraseña debe tener al menos 6 caracteres';
    END IF;

    SELECT id INTO v_id FROM auth.users WHERE email = v_email;

    IF v_id IS NULL THEN
        v_id := gen_random_uuid();
        INSERT INTO auth.users (
            instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
            confirmation_token, recovery_token, email_change_token_new, email_change
        ) VALUES (
            '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
            crypt(p_password, gen_salt('bf')), NOW(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object('full_name', p_nombre), NOW(), NOW(),
            '', '', '', ''
        );
        INSERT INTO auth.identities (user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
        VALUES (v_id, v_id::text,
                jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
                'email', NOW(), NOW(), NOW());
    ELSE
        UPDATE auth.users
        SET encrypted_password = crypt(p_password, gen_salt('bf')),
            raw_user_meta_data = jsonb_build_object('full_name', p_nombre),
            updated_at = NOW()
        WHERE id = v_id;
    END IF;

    INSERT INTO public.perfiles (user_id, usuario, nombre, rol, doctor_name)
    VALUES (v_id, lower(trim(p_usuario)), p_nombre, p_rol, p_doctor)
    ON CONFLICT (user_id) DO UPDATE
        SET usuario = EXCLUDED.usuario, nombre = EXCLUDED.nombre, rol = EXCLUDED.rol, doctor_name = EXCLUDED.doctor_name;

    RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION public.crear_usuario_app(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- Comprobación
SELECT usuario, nombre, rol, doctor_name FROM public.perfiles ORDER BY rol, usuario;
