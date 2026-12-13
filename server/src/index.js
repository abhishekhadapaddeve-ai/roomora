import { config } from './config/env.js';
import { connectDB } from './db/connection.js';
import { createApp } from './app.js';
import { bootstrapAdminIfNeeded } from './db/seed.js';

async function start() {
  await connectDB();
  await bootstrapAdminIfNeeded();

  const app = createApp();
  app.listen(config.port, () => {
    console.log(`Roomora API running on http://localhost:${config.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
