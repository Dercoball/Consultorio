-- =================================================================
-- Catálogo de médicos activos (noviembre 2026)
-- Deja disponibles en captura, turnos y hoja diaria SOLO estos médicos.
-- Los demás se desactivan (is_active = false), no se borran: sus
-- consultas y nóminas anteriores conservan el nombre.
-- Se puede correr más de una vez sin problema.
-- =================================================================

-- 1. Alta (o reactivación) de los médicos de la lista
INSERT INTO public.doctors (full_name, specialty, is_active) VALUES
('Jonathan Morales Quiroga', 'Medicina General', true),
('Justine Alitzel Zenil Jimenez', 'Medicina General', true),
('Carlos Angel Hernandez Belmont', 'Medicina General', true),
('Sailor Carolina Stephani Guillen Sanchez', 'Medicina General', true),
('Abraham Alvarez Avila', 'Medicina General', true),
('Angel Mikael Hernández León', 'Medicina General', true),
('Leslie Ericka Delgado Najera', 'Medicina General', true),
('José Antonio García Domínguez', 'Medicina General', true),
('Alexis Garcia Lopez', 'Medicina General', true),
('Mariana Rodriguez Peralta', 'Medicina General', true)
ON CONFLICT (full_name) DO UPDATE SET is_active = true;

-- 2. Desactivar a todos los que no estén en la lista
UPDATE public.doctors
SET is_active = false
WHERE full_name NOT IN (
    'Jonathan Morales Quiroga',
    'Justine Alitzel Zenil Jimenez',
    'Carlos Angel Hernandez Belmont',
    'Sailor Carolina Stephani Guillen Sanchez',
    'Abraham Alvarez Avila',
    'Angel Mikael Hernández León',
    'Leslie Ericka Delgado Najera',
    'José Antonio García Domínguez',
    'Alexis Garcia Lopez',
    'Mariana Rodriguez Peralta'
);

-- 3. Verificación
SELECT full_name, specialty, is_active FROM public.doctors ORDER BY is_active DESC, full_name;
