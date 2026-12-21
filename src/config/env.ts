import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 5000),
  databaseUrl: process.env.DATABASE_URL ?? 'mongodb://127.0.0.1:27017/pixelmart',
  clientUrl: process.env.CLIENT_URL ?? 'http://localhost:3000',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite',
  geminiApiBaseUrl:
    process.env.GEMINI_API_BASE_URL ?? 'https://generativelanguage.googleapis.com/v1beta',
} as const;
