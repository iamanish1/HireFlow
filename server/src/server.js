import { createServer } from 'node:http';
import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { loadEnv } from './config/env.js';

try {
  const env = loadEnv();
  const clientDirectory = env.SERVE_CLIENT ? fileURLToPath(new URL('../../client/dist/', import.meta.url)) : undefined;
  if (clientDirectory) {
    await access(new URL('../../client/dist/index.html', import.meta.url)).catch(() => {
      throw new Error('Frontend build is missing. Run npm run build --prefix client before starting the combined service.');
    });
  }
  await connectDatabase(env.MONGODB_URI, env.MONGODB_DNS_SERVER);
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

  const server = createServer(createApp({ clientOrigin: env.CLIENT_ORIGIN, config: env, clientDirectory }));
  server.once('error', async (error) => {
    console.error(`HTTP server failed: ${error.message}`);
    process.exitCode = 1;
    await mongoose.disconnect();
  });
  server.listen(env.PORT, '0.0.0.0', () => {
    console.log(`HireFlow API listening on port ${env.PORT}`);
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      server.close(async () => {
        await mongoose.disconnect();
      });
    });
  }
} catch (error) {
  console.error(error.name === 'Error' ? error.message : 'Backend startup failed: ' + error.name);
  process.exitCode = 1;
  await mongoose.disconnect();
}
