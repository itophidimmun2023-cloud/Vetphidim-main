import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import { hashPassword } from '../services/passwordService.js';
import { ensureInitialWardsAndSettings } from '../services/seedWardsService.js';

const seedSuperAdmin = async () => {
  const email = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD?.trim();
  const name = process.env.SUPERADMIN_NAME?.trim() || 'Phidim Municipality Super Admin';

  if (!email || !password) {
    console.error('[Seed] Please set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD in your environment variables.');
    process.exit(1);
  }

  if (password.length < 8 || password.length > 128) {
    console.error('[Seed] SUPERADMIN_PASSWORD must be between 8 and 128 characters.');
    process.exit(1);
  }

  const dbConnected = await connectDB();
  if (!dbConnected) {
    console.error('[Seed] Could not connect to MongoDB Atlas. Check MONGODB_URI.');
    process.exit(1);
  }

  await ensureInitialWardsAndSettings();

  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      email,
      name,
      role: 'superadmin',
      passwordHash: await hashPassword(password),
      isActive: true,
    });
    console.log(`[Seed] Created MongoDB Super Admin record for ${email}`);
  } else {
    user.role = 'superadmin';
    user.passwordHash = await hashPassword(password);
    user.isActive = true;
    await user.save();
    console.log(`[Seed] Updated existing MongoDB user to Super Admin: ${email}`);
  }

  await mongoose.disconnect();
  console.log('[Seed] Super Admin initialization completed.');
  process.exit(0);
};

seedSuperAdmin().catch((err) => {
  console.error('[Seed] Fatal error:', err);
  process.exit(1);
});
