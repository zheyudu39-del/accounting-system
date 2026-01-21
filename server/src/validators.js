import { z } from 'zod';

export const registerSchema = z.object({
  username: z.string().min(3).max(50),
  password: z.string().min(6).max(200)
});

export const loginSchema = z.object({
  username: z.string().min(1).max(50),
  password: z.string().min(1).max(200)
});

export const contactUpsertSchema = z.object({
  name: z.string().min(1).max(100),
  phone: z.string().max(50).optional().default(''),
  wechat: z.string().max(50).optional().default(''),
  note: z.string().max(500).optional().default('')
});

export const jobUpsertSchema = z.object({
  startAt: z.string().datetime(),
  endAt: z.string().datetime().optional().nullable(),
  location: z.string().max(200).optional().default(''),
  payerContactId: z.string().max(50).optional().nullable().default(null),
  payerName: z.string().max(100).optional().default(''),
  receivableCents: z.number().int().min(0),
  note: z.string().max(1000).optional().default('')
});

export const paymentUpsertSchema = z.object({
  jobId: z.string().min(1).max(50),
  paidAt: z.string().datetime(),
  amountCents: z.number().int().min(1),
  note: z.string().max(500).optional().default('')
});

export const expenseUpsertSchema = z.object({
  spentAt: z.string().datetime(),
  category: z.enum(['fuel', 'maintenance', 'food', 'toll', 'other']),
  amountCents: z.number().int().min(1),
  location: z.string().max(200).optional().default(''),
  note: z.string().max(500).optional().default('')
});
