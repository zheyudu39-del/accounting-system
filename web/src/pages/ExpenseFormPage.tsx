import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  apiCreateExpense,
  apiGetExpense,
  apiUpdateExpense,
  type ExpenseCategory,
  type ExpenseUpsertPayload
} from '../api';
import { useAuth } from '../auth';
import { Button, Card, ErrorAlert, Field, Input, Select, Textarea } from '../ui';
import {
  formatYuanFromCents,
  isoFromLocalDatetimeValue,
  localDatetimeValueFromIso,
  nowLocalDatetimeValue,
  parseYuanToCents
} from '../utils';

export default function ExpenseFormPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const params = useParams();
  const id = params.id;

  const editing = Boolean(id);

  const [spentAt, setSpentAt] = useState<string>(nowLocalDatetimeValue());
  const [category, setCategory] = useState<ExpenseCategory>('fuel');
  const [amountYuan, setAmountYuan] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [note, setNote] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    const t = token;

    let ignore = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        if (editing && id) {
          const res = await apiGetExpense(t, id);
          if (ignore) return;

          setSpentAt(localDatetimeValueFromIso(res.item.spentAt));
          setCategory(res.item.category);
          setAmountYuan(formatYuanFromCents(res.item.amountCents));
          setLocation(res.item.location || '');
          setNote(res.item.note || '');
        } else {
          setSpentAt(nowLocalDatetimeValue());
          setCategory('fuel');
          setAmountYuan('');
          setLocation('');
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

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;

    setError(null);

    if (!spentAt) {
      setError('请填写支出时间');
      return;
    }

    const cents = parseYuanToCents(amountYuan.trim());
    if (cents === null || cents <= 0) {
      setError('请填写正确的支出金额');
      return;
    }

    const payload: ExpenseUpsertPayload = {
      spentAt: isoFromLocalDatetimeValue(spentAt),
      category,
      amountCents: cents,
      location: location.trim(),
      note: note.trim()
    };

    setSaving(true);

    try {
      if (editing && id) {
        await apiUpdateExpense(token, id, payload);
      } else {
        await apiCreateExpense(token, payload);
      }

      navigate('/expenses', { replace: true });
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
            <div className="text-lg font-semibold text-slate-900">{editing ? '编辑支出' : '新增支出'}</div>
            <div className="text-sm text-slate-600 mt-1">油费/维修/吃饭/过路/其他</div>
          </div>
          <Link to="/expenses" className="text-sm text-slate-700 underline">
            返回列表
          </Link>
        </div>

        {error ? (
          <div className="mt-3">
            <ErrorAlert message={error} />
          </div>
        ) : null}

        {loading ? <div className="text-sm text-slate-500 mt-4">加载中...</div> : null}

        {!loading ? (
          <form className="mt-4 flex flex-col gap-3" onSubmit={onSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="支出时间">
                <Input type="datetime-local" value={spentAt} onChange={(e) => setSpentAt(e.target.value)} />
              </Field>
              <Field label="分类">
                <Select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
                  <option value="fuel">油费</option>
                  <option value="maintenance">维修</option>
                  <option value="food">吃饭</option>
                  <option value="toll">过路</option>
                  <option value="other">其他</option>
                </Select>
              </Field>
            </div>

            <Field label="金额（元）">
              <Input
                inputMode="decimal"
                value={amountYuan}
                onChange={(e) => setAmountYuan(e.target.value)}
                placeholder="例如：100"
              />
            </Field>

            <Field label="地点（可选）">
              <Input value={location} onChange={(e) => setLocation(e.target.value)} />
            </Field>

            <Field label="备注（可选）">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
            </Field>

            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? '保存中...' : '保存'}
              </Button>
            </div>
          </form>
        ) : null}
      </Card>
    </div>
  );
}
