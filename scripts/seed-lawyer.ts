/**
 * Script para crear el usuario abogado inicial.
 *
 * Uso:
 *   npx tsx scripts/seed-lawyer.ts
 *
 * O via API:
 *   curl -X POST http://localhost:9002/api/auth/seed \
 *     -H "Content-Type: application/json" \
 *     -d '{"secret":"seed-dev-secret","email":"abogado@estudio.com","password":"admin123","name":"Dr. Ejemplo"}'
 */

async function seedLawyer() {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:9002';
  const secret = process.env.SEED_SECRET || 'seed-dev-secret';

  const email = process.argv[2] || 'abogado@estudio.com';
  const password = process.argv[3] || 'admin123';
  const name = process.argv[4] || 'Dr. Ejemplo';

  console.log(`Creando usuario abogado...`);
  console.log(`  Email: ${email}`);
  console.log(`  Nombre: ${name}`);
  console.log(`  URL: ${baseUrl}/api/auth/seed`);

  try {
    const response = await fetch(`${baseUrl}/api/auth/seed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, email, password, name }),
    });

    const data = await response.json();

    if (response.ok) {
      console.log('\nUsuario creado exitosamente.');
      console.log(`  ID: ${data.userId}`);
      console.log(`\nPuede iniciar sesión en: ${baseUrl}/panel/login`);
    } else {
      console.error(`\nError: ${data.error}`);
    }
  } catch (error: any) {
    console.error(`\nError de conexión: ${error.message}`);
    console.error('Asegúrese de que el servidor esté corriendo (npm run dev).');
  }
}

seedLawyer();
