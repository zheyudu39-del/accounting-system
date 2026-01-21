import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { apiDeleteJob, apiListContacts, apiListJobs, type Contact, type Job, type JobStatus } from '../api';
import { useAuth } from '../auth';
import { Badge, Button, Card, ErrorAlert, Field, Input, Select } from '../ui';
import { formatDateTime, formatYuanWithUnit, monthKeyNow, minutesToHoursText, sumBy } from '../utils';

const statusMeta: Record<JobStatus, { text: string; tone: 'red' | 'amber' | 'green' }> = {
  unpaid: { text: '未收', tone: 'red' },
  partial: { text: '部分收', tone: 'amber' },
  paid: { text: '已结清', tone: 'green' }
};

export default function JobsPage() {
  const { token } = useAuth();

  const [month, setMonth] = useState<string>(monthKeyNow());
  const [status, setStatus] = useState<string>('');
  const [contactId, setContactId] = useState<string>('');

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      const [contactsRes, jobsRes] = await Promise.all([
        apiListContacts(token),
        apiListJobs(token, {
          month,
          status: (status || undefined) as JobStatus | undefined,
          contactId: contactId || undefined
        })
      ]);

      setContacts(contactsRes.items);
      setJobs(jobsRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, [token, month, status, contactId]);

  const summary = useMemo(() => {
    return {
      count: jobs.length,
      receivableCents: sumBy(jobs, (j) => j.receivableCents),
      paidCents: sumBy(jobs, (j) => j.paidCents),
      remainingCents: sumBy(jobs, (j) => j.remainingCents)
    };
  }, [jobs]);

  async function onDelete(job: Job) {
    if (!token) return;
    if (!window.confirm('确定删除这条干活记录吗？（收款记录也会一起删除）')) return;

    try {
      await apiDeleteJob(token, job.id);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败');
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-lg font-semibold text-slate-900">干活记录</div>
            <div className="text-sm text-slate-600 mt-1">记录到分钟：时间、地点、雇主/发工资人、应收金额</div>
          </div>
          <Link
            to="/jobs/new"
            className="px-3 py-2 rounded-md bg-slate-900 text-white text-sm"
          >
            新增干活
          </Link>
        </div>

        {error ? <div className="mt-3"><ErrorAlert message={error} /></div> : null}

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="月份">
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </Field>
          <Field label="状态">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">全部</option>
              <option value="unpaid">未收</option>
              <option value="partial">部分收</option>
              <option value="paid">已结清</option>
            </Select>
          </Field>
          <Field label="联系人">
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

        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
          <div className="rounded-md bg-slate-50 border border-slate-200 p-2">
            <div className="text-slate-600">条数</div>
            <div className="text-slate-900 font-semibold">{summary.count}</div>
          </div>
          <div className="rounded-md bg-slate-50 border border-slate-200 p-2">
            <div className="text-slate-600">应收</div>
            <div className="text-slate-900 font-semibold">{formatYuanWithUnit(summary.receivableCents)}</div>
          </div>
          <div className="rounded-md bg-slate-50 border border-slate-200 p-2">
            <div className="text-slate-600">已收（累计）</div>
            <div className="text-slate-900 font-semibold">{formatYuanWithUnit(summary.paidCents)}</div>
          </div>
          <div className="rounded-md bg-slate-50 border border-slate-200 p-2">
            <div className="text-slate-600">未收（累计）</div>
            <div className="text-slate-900 font-semibold">{formatYuanWithUnit(summary.remainingCents)}</div>
          </div>
        </div>
      </Card>

      {loading ? <div className="text-sm text-slate-500">加载中...</div> : null}

      {jobs.length === 0 && !loading ? (
        <Card>
          <div className="text-sm text-slate-600">暂无记录</div>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-3">
        {jobs.map((job) => {
          const meta = statusMeta[job.status];

          return (
            <Card key={job.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-slate-900 font-semibold truncate">
                    {job.payerName ? job.payerName : '未填写雇主'}
                  </div>
                  <div className="text-sm text-slate-600 mt-1">
                    {formatDateTime(job.startAt)}
                    {job.endAt ? ` - ${formatDateTime(job.endAt)}` : ''}
                    {job.durationMinutes !== null ? `（${minutesToHoursText(job.durationMinutes)}）` : ''}
                  </div>
                  <div className="text-sm text-slate-600 mt-1">
                    地点：{job.location || '-'}
                  </div>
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
                  详情 / 收款
                </Link>
                <Link
                  to={`/jobs/${job.id}/edit`}
                  className="px-3 py-2 rounded-md bg-slate-100 text-slate-900 text-sm"
                >
                  编辑
                </Link>
                <Button variant="danger" onClick={() => void onDelete(job)}>
                  删除
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
