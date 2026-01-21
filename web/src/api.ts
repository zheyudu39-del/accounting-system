export type User = {
  id: string;
  username: string;
};

export type Contact = {
  id: string;
  name: string;
  phone: string;
  wechat: string;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type JobStatus = 'unpaid' | 'partial' | 'paid';

export type Job = {
  id: string;
  startAt: string;
  endAt: string | null;
  location: string;
  payerContactId: string | null;
  payerName: string;
  receivableCents: number;
  note: string;
  createdAt: string;
  updatedAt: string;
  paidCents: number;
  remainingCents: number;
  status: JobStatus;
  durationMinutes: number | null;
};

export type Payment = {
  id: string;
  jobId: string;
  paidAt: string;
  amountCents: number;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseCategory = 'fuel' | 'maintenance' | 'food' | 'toll' | 'other';

export type Expense = {
  id: string;
  spentAt: string;
  category: ExpenseCategory;
  amountCents: number;
  location: string;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type SummaryStats = {
  month: string;
  receivableCents: number;
  paidCents: number;
  outstandingCents: number;
  expenseCents: number;
  netCents: number;
  workMinutes: number;
};

export type MonthlyStatsItem = {
  month: string;
  receivableCents: number;
  paidCents: number;
  expenseCents: number;
  netCents: number;
  workMinutes: number;
};

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.replace(/\/+$/, '');
}

export function getApiBaseUrl() {
  const env = (import.meta as any).env?.VITE_API_BASE_URL as string | undefined;
  if (env && env.trim()) return normalizeBaseUrl(env.trim());

  const protocol = window.location.protocol;
  const hostname = window.location.hostname;
  return `${protocol}//${hostname}:5171`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const baseUrl = getApiBaseUrl();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };

  if (token) headers.Authorization = `Bearer ${token}`;

  if (options.headers) {
    for (const [k, v] of Object.entries(options.headers as Record<string, string>)) {
      headers[k] = v;
    }
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers
  });

  const text = await res.text();
  const data = text ? (JSON.parse(text) as any) : null;

  if (!res.ok) {
    const msg = data?.error || '请求失败';
    throw new Error(msg);
  }

  return data as T;
}

export function apiRegister(username: string, password: string) {
  return apiRequest<{ token: string; user: User }>(`/api/auth/register`, {
    method: 'POST',
    body: JSON.stringify({ username, password })
  });
}

export function apiLogin(username: string, password: string) {
  return apiRequest<{ token: string; user: User }>(`/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ username, password })
  });
}

export function apiGetMe(token: string) {
  return apiRequest<User>(`/api/me`, {}, token);
}

export function apiListContacts(token: string) {
  return apiRequest<{ items: Contact[] }>(`/api/contacts`, {}, token);
}

export function apiGetContact(token: string, id: string) {
  return apiRequest<{ item: Contact }>(`/api/contacts/${encodeURIComponent(id)}`, {}, token);
}

export function apiCreateContact(token: string, payload: Omit<Contact, 'id' | 'createdAt' | 'updatedAt'>) {
  return apiRequest<{ item: Contact }>(`/api/contacts`, {
    method: 'POST',
    body: JSON.stringify(payload)
  }, token);
}

export function apiUpdateContact(token: string, id: string, payload: Omit<Contact, 'id' | 'createdAt' | 'updatedAt'>) {
  return apiRequest<{ item: Contact }>(`/api/contacts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  }, token);
}

export function apiDeleteContact(token: string, id: string) {
  return apiRequest<{ ok: true }>(`/api/contacts/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  }, token);
}

export type JobUpsertPayload = {
  startAt: string;
  endAt: string | null;
  location: string;
  payerContactId: string | null;
  payerName: string;
  receivableCents: number;
  note: string;
};

export function apiListJobs(
  token: string,
  params: { month?: string; status?: JobStatus; contactId?: string } = {}
) {
  const usp = new URLSearchParams();
  if (params.month) usp.set('month', params.month);
  if (params.status) usp.set('status', params.status);
  if (params.contactId) usp.set('contactId', params.contactId);
  const qs = usp.toString();
  return apiRequest<{ items: Job[] }>(`/api/jobs${qs ? `?${qs}` : ''}`, {}, token);
}

export function apiGetJob(token: string, id: string) {
  return apiRequest<{ item: Job }>(`/api/jobs/${encodeURIComponent(id)}`, {}, token);
}

export function apiCreateJob(token: string, payload: JobUpsertPayload) {
  return apiRequest<{ item: Job }>(`/api/jobs`, {
    method: 'POST',
    body: JSON.stringify(payload)
  }, token);
}

export function apiUpdateJob(token: string, id: string, payload: JobUpsertPayload) {
  return apiRequest<{ item: Job }>(`/api/jobs/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  }, token);
}

export function apiDeleteJob(token: string, id: string) {
  return apiRequest<{ ok: true }>(`/api/jobs/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  }, token);
}

export type PaymentUpsertPayload = {
  jobId: string;
  paidAt: string;
  amountCents: number;
  note: string;
};

export function apiListPayments(token: string, params: { jobId?: string; month?: string } = {}) {
  const usp = new URLSearchParams();
  if (params.jobId) usp.set('jobId', params.jobId);
  if (params.month) usp.set('month', params.month);
  const qs = usp.toString();
  return apiRequest<{ items: Payment[] }>(`/api/payments${qs ? `?${qs}` : ''}`, {}, token);
}

export function apiCreatePayment(token: string, payload: PaymentUpsertPayload) {
  return apiRequest<{ item: Payment }>(`/api/payments`, {
    method: 'POST',
    body: JSON.stringify(payload)
  }, token);
}

export function apiUpdatePayment(token: string, id: string, payload: PaymentUpsertPayload) {
  return apiRequest<{ item: Payment }>(`/api/payments/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  }, token);
}

export function apiDeletePayment(token: string, id: string) {
  return apiRequest<{ ok: true }>(`/api/payments/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  }, token);
}

export type ExpenseUpsertPayload = {
  spentAt: string;
  category: ExpenseCategory;
  amountCents: number;
  location: string;
  note: string;
};

export function apiListExpenses(
  token: string,
  params: { month?: string; category?: ExpenseCategory } = {}
) {
  const usp = new URLSearchParams();
  if (params.month) usp.set('month', params.month);
  if (params.category) usp.set('category', params.category);
  const qs = usp.toString();
  return apiRequest<{ items: Expense[] }>(`/api/expenses${qs ? `?${qs}` : ''}`, {}, token);
}

export function apiGetExpense(token: string, id: string) {
  return apiRequest<{ item: Expense }>(`/api/expenses/${encodeURIComponent(id)}`, {}, token);
}

export function apiCreateExpense(token: string, payload: ExpenseUpsertPayload) {
  return apiRequest<{ item: Expense }>(`/api/expenses`, {
    method: 'POST',
    body: JSON.stringify(payload)
  }, token);
}

export function apiUpdateExpense(token: string, id: string, payload: ExpenseUpsertPayload) {
  return apiRequest<{ item: Expense }>(`/api/expenses/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  }, token);
}

export function apiDeleteExpense(token: string, id: string) {
  return apiRequest<{ ok: true }>(`/api/expenses/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  }, token);
}

export function apiGetSummaryStats(token: string, month: string) {
  return apiRequest<SummaryStats>(`/api/stats/summary?month=${encodeURIComponent(month)}`, {}, token);
}

export function apiGetMonthlyStats(token: string, year: number) {
  return apiRequest<{ items: MonthlyStatsItem[] }>(`/api/stats/monthly?year=${encodeURIComponent(String(year))}`,
    {},
    token
  );
}
