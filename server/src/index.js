import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';

import { db, initDb } from './db.js';
import { authRequired, signToken } from './auth.js';
import {
  contactUpsertSchema,
  expenseUpsertSchema,
  jobUpsertSchema,
  loginSchema,
  paymentUpsertSchema,
  registerSchema
} from './validators.js';
import { diffMinutes, getMonthKeyFromIso, getTzOffsetMinutes } from './time.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

function zodErrorToMessage(err) {
  const first = err?.issues?.[0];
  if (!first) return 'Invalid request';
  return `${first.path?.join('.') || 'field'}: ${first.message}`;
}

function normalizeUserId(req) {
  const userId = req.user?.userId;
  if (!userId) throw new Error('Missing user');
  return String(userId);
}

function sum(arr, mapper) {
  let total = 0;
  for (const item of arr) total += mapper(item);
  return total;
}

function getJobPaymentSummary(job, payments) {
  const paidCents = sum(
    payments.filter((p) => p.jobId === job.id),
    (p) => p.amountCents
  );
  const remainingCents = Math.max(0, job.receivableCents - paidCents);
  const status = remainingCents === 0 ? 'paid' : paidCents > 0 ? 'partial' : 'unpaid';
  return { paidCents, remainingCents, status };
}

function jobToDto(job, payments) {
  const { paidCents, remainingCents, status } = getJobPaymentSummary(job, payments);
  const durationMinutes =
    job.endAt && job.startAt ? diffMinutes(job.startAt, job.endAt) : null;

  return {
    ...job,
    paidCents,
    remainingCents,
    status,
    durationMinutes
  };
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.post('/api/auth/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: zodErrorToMessage(parsed.error) });
  }

  const { username, password } = parsed.data;

  await db.read();

  const existing = db.data.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
  if (existing) {
    return res.status(409).json({ error: 'Username already exists' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const now = new Date().toISOString();
  const user = {
    id: nanoid(),
    username,
    passwordHash,
    createdAt: now
  };

  db.data.users.push(user);
  await db.write();

  const token = signToken({ userId: user.id, username: user.username });
  return res.json({ token, user: { id: user.id, username: user.username } });
});

app.post('/api/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: zodErrorToMessage(parsed.error) });
  }

  const { username, password } = parsed.data;

  await db.read();
  const user = db.data.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = signToken({ userId: user.id, username: user.username });
  return res.json({ token, user: { id: user.id, username: user.username } });
});

app.get('/api/me', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  await db.read();
  const user = db.data.users.find((u) => u.id === userId);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  return res.json({ id: user.id, username: user.username });
});

app.get('/api/contacts', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);
  await db.read();

  const items = db.data.contacts.filter((c) => c.userId === userId);
  items.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  return res.json({ items });
});

app.get('/api/contacts/:id', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);
  await db.read();

  const item = db.data.contacts.find((c) => c.id === req.params.id && c.userId === userId);
  if (!item) return res.status(404).json({ error: 'Not found' });

  return res.json({ item });
});

app.post('/api/contacts', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  const parsed = contactUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: zodErrorToMessage(parsed.error) });
  }

  const now = new Date().toISOString();
  const item = {
    id: nanoid(),
    userId,
    ...parsed.data,
    createdAt: now,
    updatedAt: now
  };

  await db.read();
  db.data.contacts.push(item);
  await db.write();

  return res.status(201).json({ item });
});

app.put('/api/contacts/:id', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  const parsed = contactUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: zodErrorToMessage(parsed.error) });
  }

  await db.read();
  const idx = db.data.contacts.findIndex((c) => c.id === req.params.id && c.userId === userId);
  if (idx < 0) return res.status(404).json({ error: 'Not found' });

  const now = new Date().toISOString();
  db.data.contacts[idx] = {
    ...db.data.contacts[idx],
    ...parsed.data,
    updatedAt: now
  };
  await db.write();

  return res.json({ item: db.data.contacts[idx] });
});

app.delete('/api/contacts/:id', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  await db.read();
  const before = db.data.contacts.length;
  db.data.contacts = db.data.contacts.filter((c) => !(c.id === req.params.id && c.userId === userId));

  if (db.data.contacts.length === before) {
    return res.status(404).json({ error: 'Not found' });
  }

  await db.write();
  return res.json({ ok: true });
});

app.get('/api/jobs', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);
  const month = typeof req.query.month === 'string' ? req.query.month : null;
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : null;
  const contactId = typeof req.query.contactId === 'string' ? req.query.contactId : null;

  const tzOffsetMinutes = getTzOffsetMinutes();

  await db.read();
  const payments = db.data.payments.filter((p) => p.userId === userId);

  let items = db.data.jobs.filter((j) => j.userId === userId);

  if (month) {
    items = items.filter((j) => getMonthKeyFromIso(j.startAt, tzOffsetMinutes) === month);
  }

  if (contactId) {
    items = items.filter((j) => j.payerContactId === contactId);
  }

  let dtos = items.map((j) => jobToDto(j, payments));

  if (statusFilter && ['unpaid', 'partial', 'paid'].includes(statusFilter)) {
    dtos = dtos.filter((j) => j.status === statusFilter);
  }

  dtos.sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt));

  return res.json({ items: dtos });
});

app.get('/api/jobs/:id', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  await db.read();
  const job = db.data.jobs.find((j) => j.id === req.params.id && j.userId === userId);
  if (!job) return res.status(404).json({ error: 'Not found' });

  const payments = db.data.payments.filter((p) => p.userId === userId);
  return res.json({ item: jobToDto(job, payments) });
});

app.post('/api/jobs', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  const parsed = jobUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: zodErrorToMessage(parsed.error) });
  }

  const now = new Date().toISOString();
  const item = {
    id: nanoid(),
    userId,
    ...parsed.data,
    createdAt: now,
    updatedAt: now
  };

  await db.read();
  db.data.jobs.push(item);
  await db.write();

  return res.status(201).json({ item });
});

app.put('/api/jobs/:id', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  const parsed = jobUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: zodErrorToMessage(parsed.error) });
  }

  await db.read();
  const idx = db.data.jobs.findIndex((j) => j.id === req.params.id && j.userId === userId);
  if (idx < 0) return res.status(404).json({ error: 'Not found' });

  const now = new Date().toISOString();
  db.data.jobs[idx] = {
    ...db.data.jobs[idx],
    ...parsed.data,
    updatedAt: now
  };
  await db.write();

  return res.json({ item: db.data.jobs[idx] });
});

app.delete('/api/jobs/:id', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  await db.read();
  const jobBefore = db.data.jobs.length;
  db.data.jobs = db.data.jobs.filter((j) => !(j.id === req.params.id && j.userId === userId));

  if (db.data.jobs.length === jobBefore) {
    return res.status(404).json({ error: 'Not found' });
  }

  db.data.payments = db.data.payments.filter((p) => !(p.jobId === req.params.id && p.userId === userId));

  await db.write();
  return res.json({ ok: true });
});

app.get('/api/payments', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);
  const jobId = typeof req.query.jobId === 'string' ? req.query.jobId : null;
  const month = typeof req.query.month === 'string' ? req.query.month : null;

  const tzOffsetMinutes = getTzOffsetMinutes();

  await db.read();
  let items = db.data.payments.filter((p) => p.userId === userId);

  if (jobId) items = items.filter((p) => p.jobId === jobId);
  if (month) items = items.filter((p) => getMonthKeyFromIso(p.paidAt, tzOffsetMinutes) === month);

  items.sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt));

  return res.json({ items });
});

app.post('/api/payments', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  const parsed = paymentUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: zodErrorToMessage(parsed.error) });
  }

  await db.read();
  const job = db.data.jobs.find((j) => j.id === parsed.data.jobId && j.userId === userId);
  if (!job) return res.status(404).json({ error: 'Job not found' });

  const now = new Date().toISOString();
  const item = {
    id: nanoid(),
    userId,
    ...parsed.data,
    createdAt: now,
    updatedAt: now
  };

  db.data.payments.push(item);
  await db.write();

  return res.status(201).json({ item });
});

app.put('/api/payments/:id', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  const parsed = paymentUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: zodErrorToMessage(parsed.error) });
  }

  await db.read();

  const job = db.data.jobs.find((j) => j.id === parsed.data.jobId && j.userId === userId);
  if (!job) return res.status(404).json({ error: 'Job not found' });

  const idx = db.data.payments.findIndex((p) => p.id === req.params.id && p.userId === userId);
  if (idx < 0) return res.status(404).json({ error: 'Not found' });

  const now = new Date().toISOString();
  db.data.payments[idx] = {
    ...db.data.payments[idx],
    ...parsed.data,
    updatedAt: now
  };

  await db.write();

  return res.json({ item: db.data.payments[idx] });
});

app.delete('/api/payments/:id', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  await db.read();
  const before = db.data.payments.length;
  db.data.payments = db.data.payments.filter((p) => !(p.id === req.params.id && p.userId === userId));

  if (db.data.payments.length === before) {
    return res.status(404).json({ error: 'Not found' });
  }

  await db.write();
  return res.json({ ok: true });
});

app.get('/api/expenses', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);
  const month = typeof req.query.month === 'string' ? req.query.month : null;
  const category = typeof req.query.category === 'string' ? req.query.category : null;

  const tzOffsetMinutes = getTzOffsetMinutes();

  await db.read();
  let items = db.data.expenses.filter((e) => e.userId === userId);

  if (month) items = items.filter((e) => getMonthKeyFromIso(e.spentAt, tzOffsetMinutes) === month);
  if (category && ['fuel', 'maintenance', 'food', 'toll', 'other'].includes(category)) {
    items = items.filter((e) => e.category === category);
  }

  items.sort((a, b) => Date.parse(b.spentAt) - Date.parse(a.spentAt));

  return res.json({ items });
});

app.get('/api/expenses/:id', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);
  await db.read();

  const item = db.data.expenses.find((e) => e.id === req.params.id && e.userId === userId);
  if (!item) return res.status(404).json({ error: 'Not found' });

  return res.json({ item });
});

app.post('/api/expenses', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  const parsed = expenseUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: zodErrorToMessage(parsed.error) });
  }

  const now = new Date().toISOString();
  const item = {
    id: nanoid(),
    userId,
    ...parsed.data,
    createdAt: now,
    updatedAt: now
  };

  await db.read();
  db.data.expenses.push(item);
  await db.write();

  return res.status(201).json({ item });
});

app.put('/api/expenses/:id', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  const parsed = expenseUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: zodErrorToMessage(parsed.error) });
  }

  await db.read();
  const idx = db.data.expenses.findIndex((e) => e.id === req.params.id && e.userId === userId);
  if (idx < 0) return res.status(404).json({ error: 'Not found' });

  const now = new Date().toISOString();
  db.data.expenses[idx] = {
    ...db.data.expenses[idx],
    ...parsed.data,
    updatedAt: now
  };

  await db.write();

  return res.json({ item: db.data.expenses[idx] });
});

app.delete('/api/expenses/:id', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);

  await db.read();
  const before = db.data.expenses.length;
  db.data.expenses = db.data.expenses.filter((e) => !(e.id === req.params.id && e.userId === userId));

  if (db.data.expenses.length === before) {
    return res.status(404).json({ error: 'Not found' });
  }

  await db.write();
  return res.json({ ok: true });
});

app.get('/api/stats/summary', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);
  const month = typeof req.query.month === 'string' ? req.query.month : null;

  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    return res.status(400).json({ error: 'month is required, format YYYY-MM' });
  }

  const tzOffsetMinutes = getTzOffsetMinutes();

  await db.read();

  const jobsInMonth = db.data.jobs.filter(
    (j) => j.userId === userId && getMonthKeyFromIso(j.startAt, tzOffsetMinutes) === month
  );

  const payments = db.data.payments.filter((p) => p.userId === userId);
  const expensesInMonth = db.data.expenses.filter(
    (e) => e.userId === userId && getMonthKeyFromIso(e.spentAt, tzOffsetMinutes) === month
  );
  const paymentsInMonth = payments.filter(
    (p) => getMonthKeyFromIso(p.paidAt, tzOffsetMinutes) === month
  );

  const jobDtos = jobsInMonth.map((j) => jobToDto(j, payments));

  const receivableCents = sum(jobsInMonth, (j) => j.receivableCents);
  const outstandingCents = sum(jobDtos, (j) => j.remainingCents);
  const paidCents = sum(paymentsInMonth, (p) => p.amountCents);
  const expenseCents = sum(expensesInMonth, (e) => e.amountCents);
  const netCents = paidCents - expenseCents;

  const workMinutes = sum(jobDtos, (j) => j.durationMinutes || 0);

  return res.json({
    month,
    receivableCents,
    paidCents,
    outstandingCents,
    expenseCents,
    netCents,
    workMinutes
  });
});

app.get('/api/stats/monthly', authRequired, async (req, res) => {
  const userId = normalizeUserId(req);
  const yearRaw = typeof req.query.year === 'string' ? req.query.year : null;
  const year = yearRaw ? Number(yearRaw) : null;
  if (!year || !Number.isInteger(year) || year < 2000 || year > 2100) {
    return res.status(400).json({ error: 'year is required' });
  }

  const tzOffsetMinutes = getTzOffsetMinutes();

  await db.read();

  const jobs = db.data.jobs.filter((j) => j.userId === userId);
  const payments = db.data.payments.filter((p) => p.userId === userId);
  const expenses = db.data.expenses.filter((e) => e.userId === userId);

  const byMonth = new Map();
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, '0')}`;
    byMonth.set(key, {
      month: key,
      receivableCents: 0,
      paidCents: 0,
      expenseCents: 0,
      netCents: 0,
      workMinutes: 0
    });
  }

  for (const j of jobs) {
    const key = getMonthKeyFromIso(j.startAt, tzOffsetMinutes);
    if (!key || !byMonth.has(key)) continue;
    const row = byMonth.get(key);
    row.receivableCents += j.receivableCents;
    if (j.endAt) {
      const mins = diffMinutes(j.startAt, j.endAt);
      if (mins) row.workMinutes += mins;
    }
  }

  for (const p of payments) {
    const key = getMonthKeyFromIso(p.paidAt, tzOffsetMinutes);
    if (!key || !byMonth.has(key)) continue;
    byMonth.get(key).paidCents += p.amountCents;
  }

  for (const e of expenses) {
    const key = getMonthKeyFromIso(e.spentAt, tzOffsetMinutes);
    if (!key || !byMonth.has(key)) continue;
    byMonth.get(key).expenseCents += e.amountCents;
  }

  const items = Array.from(byMonth.values()).map((r) => ({
    ...r,
    netCents: r.paidCents - r.expenseCents
  }));

  return res.json({ items });
});

app.use((err, req, res, next) => {
  if (!err) return next();
  return res.status(500).json({ error: 'Server error' });
});

const port = process.env.PORT ? Number(process.env.PORT) : 5171;

await initDb();

app.listen(port, () => {
  process.stdout.write(`server listening on http://localhost:${port}\n`);
});
