import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabase } from './seedProducts.js';

/**
 * Local demo runner that uses mongodb-memory-server (a REAL mongod binary)
 * so you can run QuickCart with 12,000 products, real indexes, and real
 * explain('executionStats') benchmarks even before installing local MongoDB
 * or setting up MongoDB Atlas.
 *
 * NOTE: Data resets when this process stops. For persistent data, use
 * `npm run seed` + `npm run dev:server` with local MongoDB or Atlas.
 */
async function startDemo() {
  if (!env.jwtSecret || env.jwtSecret === 'replace_with_a_long_random_secret_string') {
    env.jwtSecret = 'quickcart_local_demo_secret_do_not_use_in_production';
    console.log('Using temporary local demo JWT_SECRET (set a real one in server/.env for production).');
  }

  console.log('Starting local in-memory MongoDB (real mongod binary)...');
  const mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();

  await connectDB(uri);
  console.log('Connected to in-memory MongoDB. Seeding 12,000 products...');
  await seedDatabase({ count: Number(process.env.SEED_COUNT) || 12000, reset: false });

  const server = app.listen(env.port, () => {
    console.log(`\nQuickCart Demo API ready on http://localhost:${env.port}`);
    console.log('Demo Login (User):  user@quickcart.dev  / User@1234');
    console.log('Demo Login (Admin): admin@quickcart.dev / Admin@1234\n');
  });

  server.on('error', async (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `\nPort ${env.port} is already in use by another process! ` +
          `Stop that process or set PORT=5001 in server/.env and client/.env (VITE_API_TARGET=http://localhost:5001).\n`
      );
    } else {
      console.error('Server error:', err);
    }
    await disconnectDB();
    await mongoServer.stop();
    process.exit(1);
  });

  const shutdown = async () => {
    console.log('\nShutting down QuickCart Demo API...');
    server.close();
    await disconnectDB();
    await mongoServer.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startDemo().catch((err) => {
  console.error('Demo startup failed:', err);
  process.exit(1);
});
