import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

export const config = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'roomora-dev-secret-change-in-production-32chars',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/roomora',
  storageMode: process.env.STORAGE_MODE || 'local',
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 5),
  uploadsDir: path.join(serverRoot, 'uploads'),
  privateUploadsDir: path.join(serverRoot, 'private_uploads'),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || ''
  },
  ai: {
    provider: (process.env.AI_PROVIDER || '').toLowerCase(),
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || ''
  },
  maps: {
    enableApproxMaps: process.env.ENABLE_APPROX_MAPS !== 'false',
    apiKey: process.env.MAPS_API_KEY || ''
  },
  // First-admin bootstrap (no public admin registration exists).
  // When all three are set, an admin account is created on startup if missing.
  bootstrapAdmin: {
    email: (process.env.BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase(),
    password: process.env.BOOTSTRAP_ADMIN_PASSWORD || '',
    name: process.env.BOOTSTRAP_ADMIN_NAME || 'Roomora Admin'
  }
};
