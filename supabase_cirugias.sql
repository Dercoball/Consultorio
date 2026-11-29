-- ================================================================
-- Programación de cirugía: qué cirugía fue (catálogo "HONORARIOS
-- PROGRAMACIÓN DE CIRUGÍAS" del tabulador 2026). El precio va en
-- monto_programacion; en la nómina sale como PROGRAMACION DE CIRUGIA.
-- Idempotente.
-- ================================================================
ALTER TABLE public.consultas
    ADD COLUMN IF NOT EXISTS cirugia_programada TEXT;
