-- ================================================================
-- DIAGNÓSTICOS: base de conocimiento para autocompletar la captura
-- Clínica Médica El Rosario
--
-- Cada diagnóstico capturado (los varios de un registro van separados
-- con "+") se guarda una vez, en mayúsculas, con cuántas veces se ha
-- usado. Se llena sola al guardar o corregir una consulta (trigger),
-- sin importar quién captura, y la comparten recepción, médicos y
-- administración para las sugerencias.
-- Aplicar después de supabase_usuarios.sql. Es idempotente.
-- ================================================================

CREATE TABLE IF NOT EXISTS public.diagnosticos (
    nombre TEXT PRIMARY KEY,
    usos INTEGER NOT NULL DEFAULT 1,
    ultimo_uso TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_diagnosticos_usos ON public.diagnosticos (usos DESC);

-- Separa "A + B" en diagnósticos sueltos, limpios y en mayúsculas
CREATE OR REPLACE FUNCTION public.partes_diagnostico(texto TEXT)
RETURNS SETOF TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT DISTINCT upper(regexp_replace(trim(p), '\s+', ' ', 'g'))
    FROM regexp_split_to_table(coalesce(texto, ''), '\+') AS p
    WHERE trim(p) <> '';
$$;

-- Al guardar o corregir una consulta, suma sus diagnósticos a la tabla.
-- SECURITY DEFINER: el médico o recepción no necesitan permiso de escritura en la tabla.
CREATE OR REPLACE FUNCTION public.registrar_diagnosticos()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.diagnostico IS NOT DISTINCT FROM OLD.diagnostico THEN
        RETURN NEW;
    END IF;
    INSERT INTO public.diagnosticos (nombre)
    SELECT parte FROM public.partes_diagnostico(NEW.diagnostico) AS parte
    ON CONFLICT (nombre) DO UPDATE
        SET usos = public.diagnosticos.usos + 1, ultimo_uso = NOW();
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_registrar_diagnosticos ON public.consultas;
CREATE TRIGGER trg_registrar_diagnosticos
    AFTER INSERT OR UPDATE OF diagnostico ON public.consultas
    FOR EACH ROW EXECUTE FUNCTION public.registrar_diagnosticos();

-- Carga inicial con lo ya capturado (recalcula los conteos)
INSERT INTO public.diagnosticos (nombre, usos, ultimo_uso)
SELECT parte, COUNT(*), MAX(c.created_at)
FROM public.consultas c
CROSS JOIN LATERAL public.partes_diagnostico(c.diagnostico) AS parte
GROUP BY parte
ON CONFLICT (nombre) DO UPDATE
    SET usos = EXCLUDED.usos, ultimo_uso = GREATEST(public.diagnosticos.ultimo_uso, EXCLUDED.ultimo_uso);

-- Seguridad: todos los que tienen sesión la leen; solo administración la corrige
ALTER TABLE public.diagnosticos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Leer diagnósticos" ON public.diagnosticos;
DROP POLICY IF EXISTS "Admin diagnósticos" ON public.diagnosticos;
CREATE POLICY "Leer diagnósticos" ON public.diagnosticos FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin diagnósticos" ON public.diagnosticos FOR ALL TO authenticated
    USING ((SELECT public.mi_rol()) = 'admin') WITH CHECK ((SELECT public.mi_rol()) = 'admin');

-- Comprobación
SELECT nombre, usos FROM public.diagnosticos ORDER BY usos DESC, nombre LIMIT 20;
