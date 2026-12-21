import mongoose from 'mongoose';
import app from './app';
import { env } from './config/env';

const stripePrefix = env.stripeSecretKey ? env.stripeSecretKey.slice(0, 7) : 'not set';
console.log(`STRIPE_SECRET_KEY: ${env.stripeSecretKey ? 'set' : 'not set'} | prefix: ${stripePrefix}`);

const server = app.listen(env.port, () => {
  console.log(`PixelMart server running on port ${env.port}`);
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `Port ${env.port} is already in use. Stop the other process or set a different PORT in .env.`,
    );
  } else {
    console.error('Server error:', error.message);
  }
  process.exit(1);
});

async function connectDatabase(): Promise<void> {
  try {
    await mongoose.connect(env.databaseUrl, { serverSelectionTimeoutMS: 5000 });
    console.log('Connected to MongoDB');
  } catch (error) {
    console.warn(
      `Could not connect to MongoDB (${error instanceof Error ? error.message : String(error)}). ` +
        'The server is still running; set DATABASE_URL in .env to connect.',
    );
  }
}

mongoose.connection.on('error', (error) => {
  console.warn('MongoDB connection error:', error.message);
});

void connectDatabase();

function shutdown(): void {
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
