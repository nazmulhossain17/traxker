import dotenv from 'dotenv';

dotenv.config();

interface Config {
  nodeEnv: string;
  database_url: string;
  jwtSecret: string;
}

const config: Config = {
  database_url: process.env.DATABASE_URL!,
  jwtSecret: process.env.JWT_SECRET!,
  nodeEnv: process.env.NODE_ENV || 'development',
};

export default config;