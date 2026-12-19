import { rateLimit } from 'express-rate-limit';

const isTest = process.env.NODE_ENV === 'test';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

export const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 2000 : 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many search requests. Please slow down briefly.',
  },
});

export const benchmarkLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 500 : 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Benchmark rate limit reached. Please wait a minute before running again.',
  },
});
