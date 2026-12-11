import { buildApp } from './app';
import { APP_CONFIG } from './config';

async function main(): Promise<void> {
  const app = await buildApp();
  try {
    await app.listen({ port: APP_CONFIG.port, host: APP_CONFIG.host });
    console.log(`Marshrut API listening on http://${APP_CONFIG.host}:${APP_CONFIG.port}`);
  } catch (err) {
    console.error('Failed to start Marshrut API:', err);
    process.exit(1);
  }
}

void main();
