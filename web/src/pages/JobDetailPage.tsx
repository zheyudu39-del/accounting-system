import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  apiCreatePayment,
  apiDeleteJob,
  apiDeletePayment,
  apiGetContact,
  apiGetJob,
  apiListPayments,
  apiUpdatePayment,
  type Contact,
  type Job,
  type Payment,
  type PaymentUpsertPayload
} from '../api';
import { useAuth } from '../auth';
import { Badge, Button, Card, ErrorAlert, Field, Input, Textarea } from '../ui';
import {
  formatDateTime,
  formatYuanFromCents,
  formatYuanWithUnit,
  isoFromLocalDatetimeValue,
  localDatetimeValueFromIso,
  nowLocalDatetimeValue,
  parseYuanToCents
} from '../utils';

function getStatusMeta(status: Job['status']) {
  if (status === 'paid') return { text: '已结清', tone: 'green' as const };
  if (status === 'partial') return { text: '部分收', tone: 'amber' as const };
  return { text: '未收', tone: 'red' as const };
}

export default function JobDetailPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const params = useParams();
  const id = params.id;

  const [job, setJob] = useState<Job | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [contact, setContact] = useState<Contact | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [paidAt, setPaidAt] = useState<string>(nowLocalDatetimeValue());
  const [amountYuan, setAmountYuan] = useState<string>('');
  const [paymentNote, setPaymentNote] = useState<string>('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentSaving, setPaymentSaving] = useState<boolean>(false);

  async function refresh() {
    if (!token || !id) return;

    setLoading(true);
    setError(null);

    try {
      const [jobRes, paymentsRes] = await Promise.all([
        apiGetJob(token, id),
        apiListPayments(token, { jobId: id })
      ]);

      const nextJob = jobRes.item;
      setJob(nextJob);
      setPayments(paymentsRes.items);

      if (nextJob.payerContactId) {
        try {
          const c = await apiGetContact(token, nextJob.payerContactId);
          setContact(c.item);
        } catch {
          setContact(null);
        }
      } else {
        setContact(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [token, id]);

  const statusMeta = useMemo(() => {
    return job ? getStatusMeta(job.status) : null;
  }, [job]);

  function startEditPayment(p: Payment) {
    setPaymentId(p.id);
    setPaidAt(localDatetimeValueFromIso(p.paidAt));
    setAmountYuan(formatYuanFromCents(p.amountCents));
    setPaymentNote(p.note || '');
    setPaymentError(null);
  }

  function resetPaymentForm() {
    setPaymentId(null);
    setPaidAt(nowLocalDatetimeValue());
    setAmountYuan('');
    setPaymentNote('');
    setPaymentError(null);
  }

  async function onSubmitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !job) return;

    setPaymentError(null);

    const cents = parseYuanToCents(amountYuan.trim());
    if (cents === null || cents <= 0) {
      setPaymentError('请填写正确的收款金额');
      return;
    }

    if (!paidAt) {
      setPaymentError('请填写收款时间');
      return;
    }

    const payload: PaymentUpsertPayload = {
      jobId: job.id,
      paidAt: isoFromLocalDatetimeValue(paidAt),
      amountCents: cents,
      note: paymentNote.trim()
    };

    setPaymentSaving(true);

    try {
      if (paymentId) {
        await apiUpdatePayment(token, paymentId, payload);
      } else {
        await apiCreatePayment(token, payload);
      }

      resetPaymentForm();
      await refresh();
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setPaymentSaving(false);
    }
  }

  async function onDeletePayment(p: Payment) {
    if (!token) return;
    if (!window.confirm('确定删除这条收款记录吗？')) return;

    try {
      await apiDeletePayment(token, p.id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败');
    }
  }

  async function onDeleteJob() {
    if (!token || !job) return;
    if (!window.confirm('确定删除这条干活记录吗？（收款记录也会一起删除）')) return;

    try {
      await apiDeleteJob(token, job.id);
      navigate('/jobs', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败');
    }
  }

  const paymentTitle = paymentId ? '编辑收款' : '新增收款';

  if (!id) {
    return (
      <Card>
        <ErrorAlert message="缺少ID" />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-lg font-semibold text-slate-900 truncate">干活详情</div>
            <div className="text-sm text-slate-600 mt-1">{job ? job.payerName : ''}</div>
          </div>
          <div className="flex items-center gap-2">
            {statusMeta ? <Badge tone={statusMeta.tone}>{statusMeta.text}</Badge> : null}
            <Link to="/jobs" className="text-sm text-slate-700 underline">
              返回列表
            </Link>
          </div>
        </div>

        {error ? (
          <div className="mt-3">
            <ErrorAlert message={error} />
          </div>
        ) : null}

        {loading ? <div className="text-sm text-slate-500 mt-4">加载中...</div> : null}

        {job && !loading ? (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">时间</div>
              <div className="text-slate-900 font-semibold mt-1">
                {formatDateTime(job.startAt)}
                {job.endAt ? ` - ${formatDateTime(job.endAt)}` : ''}
              </div>
            </div>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">地点</div>
              <div className="text-slate-900 font-semibold mt-1">{job.location || '-'}</div>
            </div>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">应收</div>
              <div className="text-slate-900 font-semibold mt-1">{formatYuanWithUnit(job.receivableCents)}</div>
            </div>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">已收 / 未收</div>
              <div className="text-slate-900 font-semibold mt-1">
                {formatYuanWithUnit(job.paidCents)} / {formatYuanWithUnit(job.remainingCents)}
              </div>
            </div>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">联系人</div>
              <div className="text-slate-900 font-semibold mt-1">
                {contact ? (
                  <div className="flex flex-col gap-1">
                    <div>{contact.name}</div>
                    <div className="text-xs text-slate-600">电话：{contact.phone || '-'}</div>
                    <div className="text-xs text-slate-600">微信：{contact.wechat || '-'}</div>
                  </div>
                ) : job.payerContactId ? (
                  '联系人已删除'
                ) : (
                  '未选择'
                )}
              </div>
            </div>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">备注</div>
              <div className="text-slate-900 font-semibold mt-1 break-words">{job.note || '-'}</div>
            </div>

            <div className="md:col-span-2 flex flex-wrap gap-2">
              <Link
                to={`/jobs/${job.id}/edit`}
                className="px-3 py-2 rounded-md bg-slate-100 text-slate-900 text-sm"
              >
                编辑干活
              </Link>
              <Button variant="danger" onClick={() => void onDeleteJob()}>
                删除干活
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <Card>
        <div className="text-lg font-semibold text-slate-900">收款记录（支持部分付款）</div>
        <div className="text-sm text-slate-600 mt-1">每次收到钱就新增一条，系统会自动算剩余欠账</div>

        <form className="mt-4 flex flex-col gap-3" onSubmit={onSubmitPayment}>
          {paymentError ? <ErrorAlert message={paymentError} /> : null}

          <div className="text-sm text-slate-700 font-semibold">{paymentTitle}</div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="收款时间">
              <Input type="datetime-local" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
            </Field>
            <Field label="收款金额（元）">
              <Input
                inputMode="decimal"
                value={amountYuan}
                onChange={(e) => setAmountYuan(e.target.value)}
                placeholder="例如：200"
              />
            </Field>
          </div>

          <Field label="备注">
            <Textarea value={paymentNote} onChange={(e) => setPaymentNote(e.target.value)} rows={2} />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={paymentSaving}>
              {paymentSaving ? '保存中...' : '保存收款'}
            </Button>
            {paymentId ? (
              <Button type="button" variant="secondary" onClick={resetPaymentForm}>
                取消编辑
              </Button>
            ) : null}
          </div>
        </form>

        <div className="mt-4 grid grid-cols-1 gap-2">
          {payments.length === 0 ? (
            <div className="text-sm text-slate-600">暂无收款记录</div>
          ) : (
            payments.map((p) => (
              <div key={p.id} className="rounded-md border border-slate-200 bg-white p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm text-slate-600">{formatDateTime(p.paidAt)}</div>
                    <div className="text-slate-900 font-semibold mt-1">
                      {formatYuanWithUnit(p.amountCents)}
                    </div>
                    <div className="text-sm text-slate-600 mt-1 break-words">{p.note || '-'}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="secondary" onClick={() => startEditPayment(p)}>
                      编辑
                    </Button>
                    <Button type="button" variant="danger" onClick={() => void onDeletePayment(p)}>
                      删除
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
