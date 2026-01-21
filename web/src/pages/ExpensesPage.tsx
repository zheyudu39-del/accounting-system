import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { apiDeleteExpense, apiListExpenses, type Expense, type ExpenseCategory } from '../api';
import { useAuth } from '../auth';
import { Button, Card, ErrorAlert, Field, Input, Select } from '../ui';
import { formatDateTime, formatYuanWithUnit, monthKeyNow, sumBy } from '../utils';

const categoryLabel: Record<ExpenseCategory, string> = {
  fuel: '油费',
  maintenance: '维修',
  food: '吃饭',
  toll: '过路',
  other: '其他'
};

export default function ExpensesPage() {
  const { token } = useAuth();

  const [month, setMonth] = useState<string>(monthKeyNow());
  const [category, setCategory] = useState<string>('');

  const [items, setItems] = useState<Expense[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      const res = await apiListExpenses(token, {
        month,
        category: (category || undefined) as ExpenseCategory | undefined
      });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, [token, month, category]);

  const summary = useMemo(() => {
    return {
      count: items.length,
      totalCents: sumBy(items, (e) => e.amountCents)
    };
  }, [items]);

  async function onDelete(expense: Expense) {
    if (!token) return;
    if (!window.confirm('确定删除这条支出记录吗？')) return;

    try {
      await apiDeleteExpense(token, expense.id);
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
            <div className="text-lg font-semibold text-slate-900">支出</div>
            <div className="text-sm text-slate-600 mt-1">油费 / 维修 / 吃饭 / 过路 / 其他</div>
          </div>
          <Link to="/expenses/new" className="px-3 py-2 rounded-md bg-slate-900 text-white text-sm">
            新增支出
          </Link>
        </div>

        {error ? (
          <div className="mt-3">
            <ErrorAlert message={error} />
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="月份">
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </Field>
          <Field label="分类">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">全部</option>
              <option value="fuel">油费</option>
              <option value="maintenance">维修</option>
              <option value="food">吃饭</option>
              <option value="toll">过路</option>
              <option value="other">其他</option>
            </Select>
          </Field>
          <div className="text-sm text-slate-600 flex items-end">共 {summary.count} 条</div>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
          <div className="rounded-md bg-slate-50 border border-slate-200 p-2">
            <div className="text-slate-600">本月支出合计</div>
            <div className="text-slate-900 font-semibold">{formatYuanWithUnit(summary.totalCents)}</div>
          </div>
        </div>
      </Card>

      {loading ? <div className="text-sm text-slate-500">加载中...</div> : null}

      {items.length === 0 && !loading ? (
        <Card>
          <div className="text-sm text-slate-600">暂无记录</div>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-3">
        {items.map((e) => (
          <Card key={e.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-slate-900 font-semibold truncate">
                  {categoryLabel[e.category]} · {formatYuanWithUnit(e.amountCents)}
                </div>
                <div className="text-sm text-slate-600 mt-1">时间：{formatDateTime(e.spentAt)}</div>
                <div className="text-sm text-slate-600 mt-1">地点：{e.location || '-'}</div>
                <div className="text-sm text-slate-600 mt-1 break-words">备注：{e.note || '-'}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to={`/expenses/${e.id}/edit`}
                  className="px-3 py-2 rounded-md bg-slate-100 text-slate-900 text-sm"
                >
                  编辑
                </Link>
                <Button variant="danger" onClick={() => void onDelete(e)}>
                  删除
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
