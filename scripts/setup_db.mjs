import pg from 'pg';
import fs from 'fs';
const { Client } = pg;

async function setupDatabase() {
  const sql = fs.readFileSync('supabase_schema.sql', 'utf8');
  const client = new Client({
    host: 'aws-0-us-east-1.pooler.supabase.com',
    port: 6543,
    user: 'postgres.saffvvdmsvdlhcwrqhdg',
    password: 'AQ9gg#LYkpX6vQb',
    database: 'postgres',
    ssl: { rejectUnauthorized: false }
  });

  try {
    console.log('⏳ Conectando a Supabase PostgreSQL...');
    await client.connect();
    console.log('✓ Conexión establecida con éxito.');
    
    console.log('⏳ Aplicando DDL de supabase_schema.sql...');
    await client.query(sql);
    console.log('✓ Esquema y datos iniciales aplicados exitosamente!');

    const tables = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name");
    console.log('✓ Tablas creadas en el esquema public:', tables.rows.map(r => r.table_name));

    const patientsCount = await client.query("SELECT count(*) FROM public.patients");
    const servicesCount = await client.query("SELECT count(*) FROM public.services");
    const apptsCount = await client.query("SELECT count(*) FROM public.appointments");
    console.log(`✓ Registros cargados: ${patientsCount.rows[0].count} pacientes, ${servicesCount.rows[0].count} servicios, ${apptsCount.rows[0].count} admisiones.`);

    await client.end();
    console.log('🚀 Base de datos 100% lista para producción.');
  } catch (err) {
    console.error('❌ Error aplicando esquema:', err.message);
    try { await client.end(); } catch (_) {}
    process.exit(1);
  }
}

setupDatabase();
