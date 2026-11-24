// Aplica archivos SQL a la base de datos PostgreSQL de Supabase.
//
// Las credenciales se leen de variables de entorno (archivo .env en la raíz,
// que git ignora). NUNCA escribas la contraseña en este archivo.
//
//   SUPABASE_DB_HOST      ej. aws-0-us-east-1.pooler.supabase.com
//   SUPABASE_DB_PORT      ej. 6543
//   SUPABASE_DB_USER      ej. postgres.<project-ref>
//   SUPABASE_DB_PASSWORD  contraseña de la base de datos
//
// Uso:
//   node scripts/setup_db.mjs                       -> aplica supabase_schema.sql
//   node scripts/setup_db.mjs supabase_nomina.sql supabase_captura.sql ...
import pg from 'pg';
import fs from 'fs';

const { Client } = pg;

try {
  process.loadEnvFile?.('.env');
} catch {
  // sin .env: se usan las variables que ya existan en el entorno
}

const env = (name, fallback) => process.env[name] ?? fallback;

const config = {
  host: env('SUPABASE_DB_HOST'),
  port: Number(env('SUPABASE_DB_PORT', 6543)),
  user: env('SUPABASE_DB_USER'),
  password: env('SUPABASE_DB_PASSWORD', process.env.DB_PASSWORD),
  database: env('SUPABASE_DB_NAME', 'postgres'),
  ssl: { rejectUnauthorized: false },
};

const missing = ['host', 'user', 'password'].filter(k => !config[k]);
if (missing.length) {
  console.error(`❌ Faltan variables de entorno: ${missing.map(k => `SUPABASE_DB_${k.toUpperCase()}`).join(', ')}.`);
  console.error('   Agrégalas a tu archivo .env (ver .env.example).');
  process.exit(1);
}

const files = process.argv.slice(2);
if (!files.length) files.push('supabase_schema.sql');

async function setupDatabase() {
  const client = new Client(config);
  try {
    console.log('⏳ Conectando a Supabase PostgreSQL...');
    await client.connect();
    console.log('✓ Conexión establecida.');

    for (const file of files) {
      console.log(`⏳ Aplicando ${file}...`);
      await client.query(fs.readFileSync(file, 'utf8'));
      console.log(`✓ ${file} aplicado.`);
    }

    const tables = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name");
    console.log('✓ Tablas en el esquema public:', tables.rows.map(r => r.table_name).join(', '));
  } catch (err) {
    console.error('❌ Error aplicando SQL:', err.message);
    process.exitCode = 1;
  } finally {
    try { await client.end(); } catch { /* conexión ya cerrada */ }
  }
}

setupDatabase();
