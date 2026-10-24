# 🩺 SaludNova — Sistema Web para Consultorio Médico

Sistema web interno para la gestión integral de citas, expedientes clínicos y sincronización en tiempo real con **Supabase** (PostgreSQL).

---

## 🚀 Inicio Rápido

### 1. Instalación de dependencias
```bash
npm install
```

### 2. Configurar Variables de Entorno (Opcional)
Copia el archivo de ejemplo para configurar tus credenciales de Supabase:
```bash
cp .env.example .env.local
```
Edita `.env.local`:
```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key-aqui
```
> *Nota: También puedes ingresar tus credenciales directamente desde la interfaz web haciendo clic en el botón superior **"Modo Demo (Conectar)"** sin necesidad de editar archivos.*

### 3. Configurar la Base de Datos en Supabase
1. Entra a tu proyecto en [Supabase](https://supabase.com).
2. Ve a la sección **SQL Editor**.
3. Abre el archivo `supabase_schema.sql` ubicado en la raíz de este proyecto, copia todo su contenido y pégalo en el editor de Supabase.
4. Presiona **Run** para crear las tablas (`patients`, `appointments`), las políticas de seguridad RLS y los datos iniciales.

### 4. Ejecutar en Desarrollo
```bash
npm run dev
```
Abre tu navegador en `http://localhost:5173`.

---

## 📁 Estructura del Proyecto

```text
├── src/
│   ├── components/
│   │   ├── AppointmentsView.jsx      # Agenda de citas diarias y filtros
│   │   ├── PatientsView.jsx          # Directorio de pacientes y expedientes
│   │   ├── StatsView.jsx             # Métricas y control clínico
│   │   ├── Navbar.jsx                # Barra superior, reloj y perfiles
│   │   ├── NewAppointmentModal.jsx   # Modal para agendar consultas
│   │   ├── NewPatientModal.jsx       # Modal para registrar nuevos pacientes
│   │   ├── PatientDetailModal.jsx    # Expediente completo e historial clínico
│   │   ├── SupabaseConfigModal.jsx   # Modal de enlace y prueba de Supabase
│   │   └── LoginView.jsx             # Pantalla de acceso y roles (Médico/Recepción)
│   ├── lib/
│   │   └── supabase.js               # Conexión, cliente Supabase y fallback demo
│   ├── App.jsx                       # Orquestación de estado y módulos
│   ├── index.css                     # Sistema de diseño clínico en Vanilla CSS
│   └── main.jsx                      # Punto de entrada de React
├── .env.example                      # Plantilla de variables de entorno
├── .gitignore                        # Reglas de exclusión de Git (protege .env)
├── supabase_schema.sql               # Esquema DDL y políticas de seguridad RLS
└── package.json
```

---

## 🔒 Seguridad y Privacidad
* **Row Level Security (RLS):** Las políticas en `supabase_schema.sql` aseguran que solo el personal autorizado acceda a la información clínica de los pacientes.
* **Aislamiento de credenciales:** Las claves sensibles en `.env` y `.env.local` están estrictamente ignoradas en `.gitignore`.
