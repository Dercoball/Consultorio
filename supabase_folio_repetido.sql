-- ================================================================
-- FOLIOS REPETIDOS
-- Clínica Médica El Rosario
--
-- Quita la regla de folio único en las consultas: el mismo folio se
-- puede capturar más de una vez. Deja un índice normal para que las
-- búsquedas por folio sigan siendo rápidas.
-- Aplicar después de supabase_hoja_diaria.sql. Es idempotente.
-- ================================================================

DROP INDEX IF EXISTS public.uq_consultas_folio;
CREATE INDEX IF NOT EXISTS idx_consultas_folio ON public.consultas (LOWER(folio));
