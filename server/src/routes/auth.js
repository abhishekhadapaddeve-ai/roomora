import express from 'express';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import { User } from '../models/index.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import { cleanString, isValidEmail } from '../utils/sanitize.js';
import { config } from '../config/env.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters long.'),
  // Only 'seeker'/'owner' may self-register; anything else (e.g. 'admin') coerces to 'seeker'.
  role: z.preprocess(
    (v) => (v === 'owner' ? 'owner' : 'seeker'),
    z.enum(['seeker', 'owner']).default('seeker')
  ),
  seekerType: z.enum(['student', 'professional']).catch('student').optional(),
  city: z.string().optional(),
  institutionOrWorkplace: z.string().optional(),
});

router.post('/register', authLimiter, async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0].message });
    }

    const { name, email, password, role, seekerType, city, institutionOrWorkplace } = parsed.data;

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role,
      seekerType: role === 'seeker' ? (seekerType || 'student') : null,
      city: city || '',
      institutionOrWorkplace: institutionOrWorkplace || '',
    });

    const token = signToken(user);

    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        seekerType: user.seekerType,
        city: user.city,
        institutionOrWorkplace: user.institutionOrWorkplace,
        bio: user.bio,
        phone: user.phone,
        showProfilePublicly: user.showProfilePublicly,
        allowDirectContact: user.allowDirectContact,
        isActive: user.isActive,
        ownerVerified: user.ownerVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

router.post('/login', authLimiter, async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0].message });
    }

    const { email, password } = parsed.data;
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        seekerType: user.seekerType,
        city: user.city,
        institutionOrWorkplace: user.institutionOrWorkplace,
        bio: user.bio,
        phone: user.phone,
        showProfilePublicly: user.showProfilePublicly,
        allowDirectContact: user.allowDirectContact,
        isActive: user.isActive,
        ownerVerified: user.ownerVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

router.post('/forgot-password', authLimiter, async (req, res) => {
  const email = cleanString(req.body.email, 120).toLowerCase();
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const user = await User.findOne({ email });
  let devResetToken = null;
  if (user) {
    const token = randomBytes(20).toString('hex');
    const expires = new Date(Date.now() + 30 * 60 * 1000);
    user.resetToken = token;
    user.resetTokenExpires = expires;
    await user.save();
    if (config.nodeEnv !== 'production') {
      devResetToken = token;
    }
  }

  res.json({
    message:
      'If an account exists for that email, a password reset link has been prepared. Note: Outbound email is not configured on this server, so in development the reset token is returned in the response below.',
    emailConfigured: false,
    ...(devResetToken ? { devResetToken } : {}),
  });
});

router.post('/reset-password', authLimiter, async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token) {
      return res.status(400).json({ error: 'Reset token is required.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    }

    const user = await User.findOne({
      resetToken: token,
      resetTokenExpires: { $gt: new Date() },
    });
    if (!user) {
      return res.status(400).json({ error: 'This password reset token is invalid or has expired.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetToken = null;
    user.resetTokenExpires = null;
    await user.save();

    res.json({ message: 'Password updated successfully. You can now sign in with your new password.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        seekerType: user.seekerType,
        city: user.city,
        institutionOrWorkplace: user.institutionOrWorkplace,
        bio: user.bio,
        phone: user.phone,
        showProfilePublicly: user.showProfilePublicly,
        allowDirectContact: user.allowDirectContact,
        isActive: user.isActive,
        deletionRequested: user.deletionRequested,
        deletionRequestedAt: user.deletionRequestedAt,
        ownerVerified: user.ownerVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error('Get me error:', err);
    res.status(500).json({ error: 'Unable to load profile.' });
  }
});

router.patch('/profile', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const updates = {};
    if (req.body.name !== undefined) updates.name = cleanString(req.body.name, 80);
    if (req.body.city !== undefined) updates.city = cleanString(req.body.city, 80);
    if (req.body.institutionOrWorkplace !== undefined)
      updates.institutionOrWorkplace = cleanString(req.body.institutionOrWorkplace, 120);
    if (req.body.bio !== undefined) updates.bio = cleanString(req.body.bio, 500);
    if (req.body.phone !== undefined) updates.phone = cleanString(req.body.phone, 20);
    if (req.body.seekerType !== undefined && user.role === 'seeker')
      updates.seekerType = req.body.seekerType === 'professional' ? 'professional' : 'student';
    if (req.body.showProfilePublicly !== undefined)
      updates.showProfilePublicly = req.body.showProfilePublicly === true;
    if (req.body.allowDirectContact !== undefined)
      updates.allowDirectContact = req.body.allowDirectContact === true;

    if (updates.name && updates.name.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters.' });
    }

    Object.assign(user, updates);
    await user.save();

    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        seekerType: user.seekerType,
        city: user.city,
        institutionOrWorkplace: user.institutionOrWorkplace,
        bio: user.bio,
        phone: user.phone,
        showProfilePublicly: user.showProfilePublicly,
        allowDirectContact: user.allowDirectContact,
        isActive: user.isActive,
        ownerVerified: user.ownerVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

router.post('/request-deletion', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const now = new Date();
    user.deletionRequested = true;
    user.deletionRequestedAt = now;
    await user.save();

    res.json({
      message: 'Account deletion request recorded. An administrator will process permanent removal.',
      user: {
        id: user._id,
        deletionRequested: user.deletionRequested,
      },
    });
  } catch (err) {
    console.error('Request deletion error:', err);
    res.status(500).json({ error: 'Unable to process deletion request.' });
  }
});

router.post('/cancel-deletion', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    user.deletionRequested = false;
    user.deletionRequestedAt = null;
    await user.save();

    res.json({
      message: 'Account deletion request cancelled.',
      user: {
        id: user._id,
        deletionRequested: user.deletionRequested,
      },
    });
  } catch (err) {
    console.error('Cancel deletion error:', err);
    res.status(500).json({ error: 'Unable to cancel deletion request.' });
  }
});

export default router;