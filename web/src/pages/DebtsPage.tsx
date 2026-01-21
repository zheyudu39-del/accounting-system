import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { apiListContacts, apiListJobs, type Contact, type Job, type JobStatus } from '../api';
import { useAuth } from '../auth';
import { Badge, Card, ErrorAlert, Field, Input, Select } from '../ui';
import { formatDateTime, formatYuanWithUnit, monthKeyNow, sumBy } from '../utils';

type OutstandingStatus = '' | 'unpaid' | 'partial';

const statusMeta: Record<JobStatus, { text: string; tone: 'red' | 'amber' | 'green' }> = {
  unpaid: { text: '未收', tone: 'red' },
  partial: { text: '部分收', tone: 'amber' },
  paid: { text: '已结清', tone: 'green' }
};

export default function DebtsPage() {
  const { token } = useAuth();

  const [month, setMonth] = useState<string>('');
  const [status, setStatus] = useState<OutstandingStatus>('');
  const [contactId, setContactId] = useState<string>('');

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    const t = token;

    let ignore = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const [contactsRes, jobsRes] = await Promise.all([
          apiListContacts(t),
          apiListJobs(t, {
            month: month || undefined,
            contactId: contactId || undefined
          })
        ]);

        if (!ignore) {
          setContacts(contactsRes.items);
          setJobs(jobsRes.items);
        }
      } catch (err) {
        if (!ignore) {
          setError(err instanceof Error ? err.message : '加载失败');
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    void load();

    return () => {
      ignore = true;
    };
  }, [token, month, contactId]);

  const outstanding = useMemo(() => {
    let items = jobs.filter((j) => j.status !== 'paid');

    if (status) {
      items = items.filter((j) => j.status === status);
    }

    items.sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt));

    return items;
  }, [jobs, status]);

  const summary = useMemo(() => {
    return {
      count: outstanding.length,
      remainingCents: sumBy(outstanding, (j) => j.remainingCents),
      receivableCents: sumBy(outstanding, (j) => j.receivableCents),
      paidCents: sumBy(outstanding, (j) => j.paidCents)
    };
  }, [outstanding]);

  const contactMap = useMemo(() => {
    return new Map(contacts.map((c) => [c.id, c]));
  }, [contacts]);

  function quickSetThisMonth() {
    setMonth(monthKeyNow());
  }

  function clearMonth() {
    setMonth('');
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-lg font-semibold text-slate-900">欠账</div>
            <div className="text-sm text-slate-600 mt-1">默认显示全部未收/部分收（跨月份）</div>
          </div>
          <div className="text-sm text-slate-600">共 {summary.count} 条</div>
        </div>

        {error ? (
          <div className="mt-3">
            <ErrorAlert message={error} />
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="月份（可选）">
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </Field>
          <Field label="状态">
            <Select value={status} onChange={(e) => setStatus(e.target.value as OutstandingStatus)}>
              <option value="">未收 + 部分收</option>
              <option value="unpaid">只看未收</option>
              <option value="partial">只看部分收</option>
            </Select>
          </Field>
          <Field label="联系人（可选）">
            <Select value={contactId} onChange={(e) => setContactId(e.target.value)}>
              <option value="">全部</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={quickSetThisMonth}
            className="px-3 py-2 rounded-md bg-slate-100 text-slate-900 text-sm"
          >
            本月
          </button>
          <button
            type="button"
            onClick={clearMonth}
            className="px-3 py-2 rounded-md bg-slate-100 text-slate-900 text-sm"
          >
            清空月份
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
          <div className="rounded-md bg-slate-50 border border-slate-200 p-2">
            <div className="text-slate-600">应收（欠账条目）</div>
            <div className="text-slate-900 font-semibold">{formatYuanWithUnit(summary.receivableCents)}</div>
          </div>
          <div className="rounded-md bg-slate-50 border border-slate-200 p-2">
            <div className="text-slate-600">已收（欠账条目）</div>
            <div className="text-slate-900 font-semibold">{formatYuanWithUnit(summary.paidCents)}</div>
          </div>
          <div className="rounded-md bg-slate-50 border border-slate-200 p-2 md:col-span-2">
            <div className="text-slate-600">未收（欠账合计）</div>
            <div className="text-slate-900 font-semibold">{formatYuanWithUnit(summary.remainingCents)}</div>
          </div>
        </div>
      </Card>

      {loading ? <div className="text-sm text-slate-500">加载中...</div> : null}

      {outstanding.length === 0 && !loading ? (
        <Card>
          <div className="text-sm text-slate-600">暂无欠账</div>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-3">
        {outstanding.map((job) => {
          const meta = statusMeta[job.status];
          const c = job.payerContactId ? contactMap.get(job.payerContactId) : null;

          return (
            <Card key={job.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-slate-900 font-semibold truncate">{job.payerName || '未填写雇主'}</div>
                  <div className="text-sm text-slate-600 mt-1">开始：{formatDateTime(job.startAt)}</div>
                  <div className="text-sm text-slate-600 mt-1">地点：{job.location || '-'}</div>
                  {c ? (
                    <div className="text-xs text-slate-600 mt-2">
                      电话：{c.phone || '-'}，微信：{c.wechat || '-'}
                    </div>
                  ) : null}
                </div>
                <Badge tone={meta.tone}>{meta.text}</Badge>
              </div>

              <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                <div className="rounded-md bg-slate-50 border border-slate-200 p-2">
                  <div className="text-slate-600">应收</div>
                  <div className="text-slate-900 font-semibold">{formatYuanWithUnit(job.receivableCents)}</div>
                </div>
                <div className="rounded-md bg-slate-50 border border-slate-200 p-2">
                  <div className="text-slate-600">已收</div>
                  <div className="text-slate-900 font-semibold">{formatYuanWithUnit(job.paidCents)}</div>
                </div>
                <div className="rounded-md bg-slate-50 border border-slate-200 p-2">
                  <div className="text-slate-600">未收</div>
                  <div className="text-slate-900 font-semibold">{formatYuanWithUnit(job.remainingCents)}</div>
                </div>
                <div className="rounded-md bg-slate-50 border border-slate-200 p-2">
                  <div className="text-slate-600">备注</div>
                  <div className="text-slate-900 font-semibold truncate">{job.note || '-'}</div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  to={`/jobs/${job.id}`}
                  className="px-3 py-2 rounded-md bg-slate-900 text-white text-sm"
                >
                  去收款 / 详情
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
