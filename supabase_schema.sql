-- ================================================================
-- ESQUEMA DE BASE DE DATOS PARA CONSULTORIO MÉDICO (SUPABASE)
-- Copia y pega este script en el SQL Editor de tu proyecto en Supabase
-- ================================================================

-- 1. Habilitar extensión para UUIDs
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABLA DE PACIENTES
CREATE TABLE IF NOT EXISTS public.patients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name TEXT NOT NULL,
    document_id TEXT UNIQUE NOT NULL,
    phone TEXT,
    email TEXT,
    birth_date DATE,
    gender TEXT CHECK (gender IN ('Masculino', 'Femenino', 'Otro')),
    blood_type TEXT CHECK (blood_type IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
    allergies TEXT DEFAULT 'Ninguna conocida',
    medical_history TEXT,
    emergency_contact TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 3. TABLA DE CITAS MÉDICAS
CREATE TABLE IF NOT EXISTS public.appointments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
    doctor_name TEXT NOT NULL DEFAULT 'Dr. Alejandro Morales',
    specialty TEXT NOT NULL DEFAULT 'Medicina General',
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    duration_minutes INTEGER DEFAULT 30,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'confirmada', 'atendida', 'cancelada')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 4. ÍNDICES PARA BÚSQUEDA RÁPIDA
CREATE INDEX IF NOT EXISTS idx_patients_document ON public.patients(document_id);
CREATE INDEX IF NOT EXISTS idx_patients_name ON public.patients(full_name);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON public.appointments(appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON public.appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON public.appointments(status);

-- 5. HABILITAR SEGURIDAD A NIVEL DE FILA (RLS)
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- Políticas de acceso para usuarios autenticados (Médicos y Personal de recepción)
CREATE POLICY "Permitir lectura completa a usuarios autenticados" 
    ON public.patients FOR SELECT TO authenticated USING (true);

CREATE POLICY "Permitir inserción y edición a usuarios autenticados" 
    ON public.patients FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Permitir gestión de citas a usuarios autenticados" 
    ON public.appointments FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Política de lectura pública/anon (opcional para desarrollo inicial)
CREATE POLICY "Permitir acceso anon temporal para pruebas" 
    ON public.patients FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "Permitir acceso anon temporal a citas para pruebas" 
    ON public.appointments FOR ALL TO anon USING (true) WITH CHECK (true);

-- 6. HABILITAR SUPABASE REALTIME PARA LAS CITAS (Actualizaciones en vivo)
ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.patients;

-- 7. DATOS DEMO DE EJEMPLO
INSERT INTO public.patients (id, full_name, document_id, phone, email, birth_date, gender, blood_type, allergies, medical_history) 
VALUES
('b3c10a40-1011-411a-8bb1-000000000001', 'Valentina Reyes Gómez', 'ID-10823491', '+52 55 1234 5678', 'valentina.reyes@email.com', '1992-06-15', 'Femenino', 'O+', 'Penicilina', 'Hipertensión leve controlada con dieta.'),
('b3c10a40-1011-411a-8bb1-000000000002', 'Carlos Eduardo Mendoza', 'ID-20948512', '+52 55 9876 5432', 'carlos.mendoza@email.com', '1985-11-20', 'Masculino', 'A+', 'Ninguna', 'Sin antecedentes crónicos de relevancia.'),
('b3c10a40-1011-411a-8bb1-000000000003', 'Mariana Torres Silva', 'ID-31847192', '+52 55 4567 8901', 'mariana.ts@email.com', '2001-03-08', 'Femenino', 'B+', 'Sulfamidas, Mariscos', 'Asma bronquial estacional.')
ON CONFLICT (document_id) DO NOTHING;

INSERT INTO public.appointments (id, patient_id, doctor_name, specialty, appointment_date, appointment_time, duration_minutes, reason, status, notes)
VALUES
('c4d21b51-2022-522b-9cc2-000000000001', 'b3c10a40-1011-411a-8bb1-000000000001', 'Dr. Alejandro Morales', 'Medicina General', CURRENT_DATE, '09:00:00', 30, 'Control mensual de presión arterial', 'confirmada', 'Traer bitácora de tomas matutinas.'),
('c4d21b51-2022-522b-9cc2-000000000002', 'b3c10a40-1011-411a-8bb1-000000000002', 'Dr. Alejandro Morales', 'Medicina General', CURRENT_DATE, '10:30:00', 45, 'Evaluación de dolor lumbar agudo', 'pendiente', 'Presenta molestia al flexionar desde hace 4 días.'),
('c4d21b51-2022-522b-9cc2-000000000003', 'b3c10a40-1011-411a-8bb1-000000000003', 'Dra. Sofía Valenzuela', 'Pediatría y Alergias', CURRENT_DATE, '11:45:00', 30, 'Revisión por cuadro de alergia estacional', 'confirmada', 'Paciente refiere brote leve en brazos.')
ON CONFLICT DO NOTHING;
