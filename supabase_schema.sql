-- ================================================================
-- ESQUEMA DE BASE DE DATOS - CLÍNICA MÉDICA EL ROSARIO (SUPABASE)
-- Enfoque Administrativo: Admisiones, Turnos, Tipos de Ingreso y Tarifas
-- ================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. TABLA DE SERVICIOS Y TARIFAS MÉDICAS (CATÁLOGO DE PRECIOS)
CREATE TABLE IF NOT EXISTS public.services (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('Consulta', 'Hospitalización', 'Cirugía', 'Urgencias', 'Estudio')),
    price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    doctor_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00, -- Honorario fijo del médico por este servicio
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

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

-- 3. TABLA DE ADMISIONES, CITAS E INGRESOS CLÍNICOS
CREATE TABLE IF NOT EXISTS public.appointments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
    service_id UUID REFERENCES public.services(id) ON DELETE SET NULL,
    doctor_name TEXT NOT NULL DEFAULT 'Dr. Alejandro Morales',
    specialty TEXT NOT NULL DEFAULT 'Medicina General',
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    duration_minutes INTEGER DEFAULT 30,
    
    -- Campos Administrativos
    shift TEXT NOT NULL DEFAULT 'matutino' CHECK (shift IN ('matutino', 'vespertino')),
    admission_type TEXT NOT NULL DEFAULT 'consulta_externa' CHECK (admission_type IN ('consulta_externa', 'hospitalizacion', 'cirugia_programada', 'urgencias', 'estudio')),
    room_bed TEXT, -- Habitación o Cama asignada si aplica
    cost NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    doctor_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00, -- Honorario congelado al registrar la admisión
    payment_status TEXT NOT NULL DEFAULT 'pendiente' CHECK (payment_status IN ('pendiente', 'pagado', 'anticipo')),
    
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'confirmada', 'atendida', 'cancelada')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 3b. CATÁLOGO DE MÉDICOS (la nómina agrupa por nombre)
CREATE TABLE IF NOT EXISTS public.doctors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name TEXT UNIQUE NOT NULL,
    specialty TEXT NOT NULL DEFAULT 'Medicina General',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 4. ÍNDICES DE RENDIMIENTO
CREATE INDEX IF NOT EXISTS idx_appointments_doctor ON public.appointments(doctor_name);
CREATE INDEX IF NOT EXISTS idx_services_category ON public.services(category);
CREATE INDEX IF NOT EXISTS idx_patients_document ON public.patients(document_id);
CREATE INDEX IF NOT EXISTS idx_patients_name ON public.patients(full_name);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON public.appointments(appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_shift ON public.appointments(shift);
CREATE INDEX IF NOT EXISTS idx_appointments_type ON public.appointments(admission_type);
CREATE INDEX IF NOT EXISTS idx_appointments_payment ON public.appointments(payment_status);

-- 5. SEGURIDAD A NIVEL DE FILA (RLS)
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;

-- Solo en una base nueva: con supabase_usuarios.sql aplicado (tabla perfiles) manda el rol de cada quien
DO $$
BEGIN
    IF to_regclass('public.perfiles') IS NULL THEN
        CREATE POLICY "Lectura pública/anon de servicios" ON public.services FOR ALL TO anon USING (true) WITH CHECK (true);
        CREATE POLICY "Gestión de servicios a usuarios autenticados" ON public.services FOR ALL TO authenticated USING (true) WITH CHECK (true);

        CREATE POLICY "Acceso a pacientes anon" ON public.patients FOR ALL TO anon USING (true) WITH CHECK (true);
        CREATE POLICY "Acceso a pacientes autenticados" ON public.patients FOR ALL TO authenticated USING (true) WITH CHECK (true);

        CREATE POLICY "Acceso a citas anon" ON public.appointments FOR ALL TO anon USING (true) WITH CHECK (true);
        CREATE POLICY "Acceso a médicos anon" ON public.doctors FOR ALL TO anon USING (true) WITH CHECK (true);
        CREATE POLICY "Acceso a médicos autenticados" ON public.doctors FOR ALL TO authenticated USING (true) WITH CHECK (true);

        CREATE POLICY "Acceso a citas autenticados" ON public.appointments FOR ALL TO authenticated USING (true) WITH CHECK (true);
    END IF;
END $$;

-- 6. HABILITAR REALTIME
ALTER PUBLICATION supabase_realtime ADD TABLE public.services;
ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.patients;

-- 7. DATOS INICIALES: CATÁLOGO DE PRECIOS Y TARIFAS
INSERT INTO public.services (id, code, name, category, price, description)
VALUES
('a1111111-0000-0000-0000-000000000001', 'SRV-CON-01', 'Consulta Medicina General', 'Consulta', 500.00, 'Valoración médica clínica general y diagnóstico.'),
('a1111111-0000-0000-0000-000000000002', 'SRV-CON-02', 'Consulta con Especialista', 'Consulta', 850.00, 'Pediatría, Cirugía, Ortopedia o Medicina Interna.'),
('a1111111-0000-0000-0000-000000000003', 'SRV-HOSP-01', 'Hospitalización Estándar (Día/Cama)', 'Hospitalización', 2800.00, 'Incluye monitoreo de enfermería 24 hrs y cama hospitalaria.'),
('a1111111-0000-0000-0000-000000000004', 'SRV-HOSP-02', 'Hospitalización Suite / Privada (Día)', 'Hospitalización', 4200.00, 'Habitación privada con comodidades para acompañante.'),
('a1111111-0000-0000-0000-000000000005', 'SRV-CIR-01', 'Cirugía Menor Ambulatoria', 'Cirugía', 7500.00, 'Uso de quirófano menor, anestesia local y recuperación.'),
('a1111111-0000-0000-0000-000000000006', 'SRV-CIR-02', 'Cirugía Mayor Programada', 'Cirugía', 18500.00, 'Derecho de quirófano general, insumos quirúrgicos y recuperación.'),
('a1111111-0000-0000-0000-000000000007', 'SRV-URG-01', 'Atención Médica en Urgencias', 'Urgencias', 1200.00, 'Ingreso inmediato, estabilización médica y valoración.')
ON CONFLICT (code) DO NOTHING;

-- DATOS DEMO: PACIENTES
INSERT INTO public.patients (id, full_name, document_id, phone, email, birth_date, gender, blood_type, allergies, medical_history) 
VALUES
('b3c10a40-1011-411a-8bb1-000000000001', 'Valentina Reyes Gómez', 'ID-10823491', '+52 55 1234 5678', 'valentina.reyes@email.com', '1992-06-15', 'Femenino', 'O+', 'Penicilina', 'Hipertensión leve controlada con dieta.'),
('b3c10a40-1011-411a-8bb1-000000000002', 'Carlos Eduardo Mendoza', 'ID-20948512', '+52 55 9876 5432', 'carlos.mendoza@email.com', '1985-11-20', 'Masculino', 'A+', 'Ninguna', 'Intervención previa de rodilla derecha.'),
('b3c10a40-1011-411a-8bb1-000000000003', 'Mariana Torres Silva', 'ID-31847192', '+52 55 4567 8901', 'mariana.ts@email.com', '2001-03-08', 'Femenino', 'B+', 'Sulfamidas', 'Asma bronquial estacional.')
ON CONFLICT (document_id) DO NOTHING;

-- DATOS DEMO: ADMISIONES CON TURNO Y TIPO DE INGRESO
INSERT INTO public.appointments (id, patient_id, service_id, doctor_name, specialty, appointment_date, appointment_time, shift, admission_type, room_bed, cost, payment_status, reason, status, notes)
VALUES
('c4d21b51-2022-522b-9cc2-000000000001', 'b3c10a40-1011-411a-8bb1-000000000001', 'a1111111-0000-0000-0000-000000000001', 'Dr. Alejandro Morales', 'Medicina General', CURRENT_DATE, '09:00:00', 'matutino', 'consulta_externa', NULL, 500.00, 'pagado', 'Control mensual de presión arterial', 'atendida', 'Cobro registrado en caja recepción.'),
('c4d21b51-2022-522b-9cc2-000000000002', 'b3c10a40-1011-411a-8bb1-000000000002', 'a1111111-0000-0000-0000-000000000006', 'Dr. Gabriel Soto', 'Traumatología y Cirugía', CURRENT_DATE, '11:30:00', 'matutino', 'cirugia_programada', 'Quirófano 2 / Cama 104', 18500.00, 'anticipo', 'Artroscopía de rodilla derecha', 'confirmada', 'Anticipo del 50% cubierto. Paciente en preparación.'),
('c4d21b51-2022-522b-9cc2-000000000003', 'b3c10a40-1011-411a-8bb1-000000000003', 'a1111111-0000-0000-0000-000000000003', 'Dra. Sofía Valenzuela', 'Medicina Interna', CURRENT_DATE, '16:00:00', 'vespertino', 'hospitalizacion', 'Habitación 205', 2800.00, 'pendiente', 'Ingreso por observación de broncoespasmo agudo', 'pendiente', 'Pendiente liquidar depósito de hospitalización.')
ON CONFLICT DO NOTHING;
