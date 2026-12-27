# 🩺 Clínica Médica El Rosario — Sistema Web Interno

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

### 3b. Activar la nómina de médicos (bases ya existentes)
Si su base se creó antes del módulo de Nómina, corran también `supabase_nomina.sql` en el SQL Editor. Agrega:

- `services.doctor_fee`: el honorario fijo que recibe el médico por cada servicio.
- `appointments.doctor_fee`: el honorario que se guarda en cada admisión al registrarla.
- La tabla `doctors`: el catálogo de médicos que usa recepción.

Es idempotente, así que se puede correr más de una vez. Después capturen el honorario de cada servicio en **Tarifas**.

**Cómo funciona el corte:** en **Nómina** entran todas las admisiones marcadas como *atendidas* de lunes a domingo, agrupadas por médico. Cada médico tiene su botón **Descargar Excel**.

### 3c. Captura de consultas (bases ya existentes)
Corran en este orden en el SQL Editor, después de `supabase_nomina.sql`:

1. `supabase_captura.sql`: tablas `consultas` y `honorarios`.
2. `supabase_extras.sql`: tipo de pago, extras, visita (primera vez / subsecuente) y precios de consulta general y nocturna.

3. `supabase_tabulador.sql`: precios del tabulador "Honorarios médico general 2026 (50 %)", lista de procedimientos, hospitalización por día y la tabla `turnos`.
4. `supabase_ajustes.sql`: ajustes al total de la nómina (cuando se edita el TOTAL de un médico en la vista previa).
5. `supabase_hoja_diaria.sql`: sexo, edad y diagnóstico del paciente (Hoja diaria), tipo de guardia de los turnos, puesto del médico por semana (tabla `roles_nomina`), tipo de pago "Ayudantía", registros "SIN FOLIO" (se pueden repetir) y estado pendiente/terminado de cada registro.
6. `supabase_folio_repetido.sql`: permite capturar el mismo folio más de una vez.
7. `supabase_sin_pago.sql`, `supabase_en_hoja.sql` y `supabase_cirugias.sql`: "Sin tipo de pago", quitar registros de la hoja diaria y qué cirugía se programó.
8. `supabase_medicos.sql`: médicos activos.
9. `supabase_usuarios.sql`: cuentas y permisos por rol. **Es la que protege los datos: sin ella cualquiera con la llave pública los lee.**
10. `supabase_diagnosticos.sql`: diagnósticos para autocompletar.

`supabase_seguridad.sql` ya no se usa (la reemplaza `supabase_usuarios.sql`).

También se pueden aplicar desde la terminal con `node scripts/setup_db.mjs <archivos.sql>`, llenando antes las variables `SUPABASE_DB_*` en `.env` (ver `.env.example`).

**En la base que ya está en uso no los vuelvas a correr sin necesidad:** `supabase_extras.sql`, `supabase_tabulador.sql` y `supabase_hoja_diaria.sql` regresan los precios a los del tabulador, y `supabase_medicos.sql` da de baja a los médicos que no estén en su lista. Los precios se cambian en **Nómina > Honorarios**.

### 3d. Probar y publicar
```bash
npm test               # dictado, pagos, nómina y guardado sin señal
npm run deploy:pages   # revisa el .env, corre las pruebas y publica
```
Si falta algo en `.env` o falla una prueba, no se publica nada y sigue la versión anterior.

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
* **Row Level Security (RLS):** con `supabase_usuarios.sql` aplicada, cada quien ve solo lo que le toca según su rol.
* **Pendiente:** `LOGIN_SIN_CONTRASENA` está en `true` (`src/lib/sesion.js`): basta saber un usuario para entrar. Hay que apagarlo y dar una contraseña a cada cuenta.
* **Aislamiento de credenciales:** Las claves sensibles en `.env` y `.env.local` están estrictamente ignoradas en `.gitignore`.
