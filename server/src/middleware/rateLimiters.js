import rateLimit from 'express-rate-limit';

const isTest = process.env.NODE_ENV === 'test';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 200 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a few minutes and try again.' }
});

export const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 200 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'You are sending messages too quickly. Please wait a moment before sending another.' }
});

export const reportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 200 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many reports submitted in a short period. Please try again later.' }
});
