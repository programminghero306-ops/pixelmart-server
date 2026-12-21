import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 5000),
  databaseUrl: process.env.DATABASE_URL ?? 'mongodb://127.0.0.1:27017/pixelmart',
  clientUrl: process.env.CLIENT_URL ?? 'http://localhost:3000',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
} as const;
