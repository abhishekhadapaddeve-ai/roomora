import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import { User } from '../models/index.js';
import { Listing } from '../models/Listing.js';
import { connectDB } from './connection.js';
import { config } from '../config/env.js';

/**
 * Roomora ships with an empty database — there is no demo data.
 * The only bootstrap action is creating the FIRST admin account from
 * environment variables (public registration cannot create admins):
 *
 *   BOOTSTRAP_ADMIN_EMAIL=you@example.com
 *   BOOTSTRAP_ADMIN_PASSWORD=<strong-password>
 *   BOOTSTRAP_ADMIN_NAME=Your Name (optional)
 *
 * If any of email/password are unset, bootstrap is skipped silently.
 * If the admin already exists, nothing happens (idempotent).
 */
export async function bootstrapAdminIfNeeded() {
  const { email, password, name } = config.bootstrapAdmin;
  if (!email || !password) {
    return { bootstrapped: false, reason: 'BOOTSTRAP_ADMIN_EMAIL/PASSWORD not set' };
  }

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    return { bootstrapped: false, reason: 'admin already exists' };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({
    name: name || 'Roomora Admin',
    email,
    passwordHash,
    role: 'admin',
    seekerType: null,
    city: '',
    institutionOrWorkplace: 'Roomora Trust & Safety',
    bio: 'Platform administrator.',
    phone: '',
    isActive: true,
  });

  console.log(`[bootstrap] Admin account created for ${email} from environment configuration.`);
  return { bootstrapped: true };
}

// Backwards-compatible name used by server startup; never seeds demo data.
export async function seedIfEmpty() {
  return bootstrapAdminIfNeeded();
}

// CLI entrypoint: `npm run seed` — bootstraps admin (if configured) and reports counts.
const isMain = (() => {
  try {
    return process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
  } catch {
    return false;
  }
})();

if (isMain) {
  await connectDB();
  const result = await bootstrapAdminIfNeeded();
  const [users, listings] = await Promise.all([User.countDocuments(), Listing.countDocuments()]);
  console.log('Bootstrap result:', result);
  console.log(`Database status: ${users} user(s), ${listings} listing(s). Roomora does not seed demo data — accounts are created by registering in the app.`);
  await mongoose.disconnect();
  process.exit(0);
}
