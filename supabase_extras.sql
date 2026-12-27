-- ================================================================
-- TIPO DE PAGO, EXTRAS Y VISITA EN LA CAPTURA
-- Clínica Médica El Rosario
--
-- Aplicar en el SQL Editor de Supabase DESPUÉS de supabase_captura.sql.
-- Es idempotente.
-- ================================================================

-- 1. Tipos de pago: además de consulta general/nocturna
ALTER TABLE public.consultas DROP CONSTRAINT IF EXISTS consultas_tipo_check;
ALTER TABLE public.consultas ADD CONSTRAINT consultas_tipo_check CHECK (tipo IN (
    'general', 'nocturna', 'hospitalizacion', 'cirugia_programada', 'ingreso_programado', 'corta_estancia', 'ayudantia', 'sin_pago'
));

-- 2. Visita, extras y total
ALTER TABLE public.consultas
    ADD COLUMN IF NOT EXISTS visita TEXT NOT NULL DEFAULT 'primera_vez',
    ADD COLUMN IF NOT EXISTS programacion_cirugia BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS monto_programacion NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS puntos_sutura INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS monto_sutura NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS procedimiento BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS monto_procedimiento NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS total NUMERIC(10, 2);

ALTER TABLE public.consultas DROP CONSTRAINT IF EXISTS consultas_visita_check;
ALTER TABLE public.consultas ADD CONSTRAINT consultas_visita_check CHECK (visita IN ('primera_vez', 'subsecuente'));

ALTER TABLE public.consultas DROP CONSTRAINT IF EXISTS consultas_puntos_check;
ALTER TABLE public.consultas ADD CONSTRAINT consultas_puntos_check CHECK (puntos_sutura BETWEEN 0 AND 25);

-- Registros capturados antes de este cambio: el total es el honorario
UPDATE public.consultas
SET total = honorario + monto_programacion + monto_sutura + monto_procedimiento
WHERE total IS NULL;

-- 3. Honorarios por concepto
ALTER TABLE public.honorarios DROP CONSTRAINT IF EXISTS honorarios_tipo_check;
ALTER TABLE public.honorarios ADD CONSTRAINT honorarios_tipo_check CHECK (tipo IN (
    'general', 'nocturna', 'hospitalizacion', 'cirugia_programada', 'ingreso_programado', 'corta_estancia',
    'programacion_cirugia', 'punto_sutura', 'procedimiento'
));

-- Precios indicados por la clínica: consulta general $125, nocturna $150, punto de sutura $55
INSERT INTO public.honorarios (tipo, monto) VALUES ('general', 125), ('nocturna', 150)
ON CONFLICT (tipo) DO UPDATE SET monto = EXCLUDED.monto, updated_at = NOW();

-- El resto en $0 para capturarlos en Nómina > Honorarios
INSERT INTO public.honorarios (tipo, monto) VALUES
    ('hospitalizacion', 0),
    ('cirugia_programada', 0),
    ('ingreso_programado', 0),
    ('corta_estancia', 0),
    ('programacion_cirugia', 0),
    ('punto_sutura', 55),
    ('procedimiento', 0)
ON CONFLICT (tipo) DO NOTHING;
