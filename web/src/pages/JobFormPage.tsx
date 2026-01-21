import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  apiCreateJob,
  apiGetJob,
  apiListContacts,
  apiUpdateJob,
  type Contact,
  type JobUpsertPayload
} from '../api';
import { useAuth } from '../auth';
import { Button, Card, ErrorAlert, Field, Input, Select, Textarea } from '../ui';
import {
  formatYuanFromCents,
  isoFromLocalDatetimeValue,
  localDatetimeValueFromIso,
  monthKeyNow,
  nowLocalDatetimeValue,
  parseYuanToCents
} from '../utils';

export default function JobFormPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const params = useParams();
  const id = params.id;

  const editing = Boolean(id);

  const [contacts, setContacts] = useState<Contact[]>([]);

  const [startAt, setStartAt] = useState<string>(`${monthKeyNow()}-01T08:00`);
  const [endAt, setEndAt] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [payerContactId, setPayerContactId] = useState<string>('');
  const [payerName, setPayerName] = useState<string>('');
  const [receivableYuan, setReceivableYuan] = useState<string>('');
  const [note, setNote] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const contactMap = useMemo(() => {
    return new Map(contacts.map((c) => [c.id, c]));
  }, [contacts]);

  useEffect(() => {
    if (!token) return;

    const t = token;

    let ignore = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const contactsRes = await apiListContacts(t);
        if (ignore) return;
        setContacts(contactsRes.items);

        if (editing && id) {
          const jobRes = await apiGetJob(t, id);
          if (ignore) return;

          const job = jobRes.item;
          setStartAt(localDatetimeValueFromIso(job.startAt));
          setEndAt(job.endAt ? localDatetimeValueFromIso(job.endAt) : '');
          setLocation(job.location || '');
          setPayerContactId(job.payerContactId || '');
          setPayerName(job.payerName || '');
          setReceivableYuan(formatYuanFromCents(job.receivableCents));
          setNote(job.note || '');
        } else {
          setStartAt(nowLocalDatetimeValue());
          setEndAt('');
          setLocation('');
          setPayerContactId('');
          setPayerName('');
          setReceivableYuan('');
          setNote('');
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
  }, [token, editing, id]);

  function onSelectContact(nextId: string) {
    setPayerContactId(nextId);
    if (!nextId) return;

    const c = contactMap.get(nextId);
    if (c && !payerName.trim()) {
      setPayerName(c.name);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;

    setError(null);

    if (!startAt) {
      setError('请填写开始时间');
      return;
    }

    const receivableCents = parseYuanToCents(receivableYuan.trim());
    if (receivableCents === null || receivableCents <= 0) {
      setError('请填写正确的应收金额');
      return;
    }

    const payerNameFinal = payerName.trim() || contactMap.get(payerContactId)?.name || '';
    if (!payerNameFinal) {
      setError('请填写发工资的人（或选择联系人）');
      return;
    }

    if (endAt) {
      const s = new Date(startAt).getTime();
      const eMs = new Date(endAt).getTime();
      if (Number.isFinite(s) && Number.isFinite(eMs) && eMs < s) {
        setError('结束时间不能早于开始时间');
        return;
      }
    }

    const payload: JobUpsertPayload = {
      startAt: isoFromLocalDatetimeValue(startAt),
      endAt: endAt ? isoFromLocalDatetimeValue(endAt) : null,
      location: location.trim(),
      payerContactId: payerContactId ? payerContactId : null,
      payerName: payerNameFinal,
      receivableCents,
      note: note.trim()
    };

    setSaving(true);

    try {
      if (editing && id) {
        await apiUpdateJob(token, id, payload);
        navigate(`/jobs/${id}`, { replace: true });
      } else {
        const created = await apiCreateJob(token, payload);
        navigate(`/jobs/${created.item.id}`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-lg font-semibold text-slate-900">{editing ? '编辑干活' : '新增干活'}</div>
            <div className="text-sm text-slate-600 mt-1">时间精确到分钟</div>
          </div>
          <Link to="/jobs" className="text-sm text-slate-700 underline">
            返回列表
          </Link>
        </div>

        {error ? <div className="mt-3"><ErrorAlert message={error} /></div> : null}

        {loading ? <div className="text-sm text-slate-500 mt-4">加载中...</div> : null}

        {!loading ? (
          <form className="mt-4 flex flex-col gap-3" onSubmit={onSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="开始时间">
                <Input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
              </Field>
              <Field label="结束时间（可选）">
                <Input type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} />
              </Field>
            </div>

            <Field label="地点">
              <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="例如：某工地/厂里" />
            </Field>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="联系人（可选）">
                <Select value={payerContactId} onChange={(e) => onSelectContact(e.target.value)}>
                  <option value="">不选择</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="发工资的人（雇主）">
                <Input value={payerName} onChange={(e) => setPayerName(e.target.value)} placeholder="必填" />
              </Field>
            </div>

            <Field label="应收金额（元）">
              <Input
                inputMode="decimal"
                value={receivableYuan}
                onChange={(e) => setReceivableYuan(e.target.value)}
                placeholder="例如：500 或 500.00"
              />
            </Field>

            <Field label="备注">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
            </Field>

            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? '保存中...' : '保存'}
              </Button>
              <Link
                to="/contacts/new"
                className="px-3 py-2 rounded-md bg-slate-100 text-slate-900 text-sm"
              >
                新增联系人
              </Link>
            </div>
          </form>
        ) : null}
      </Card>
    </div>
  );
}
