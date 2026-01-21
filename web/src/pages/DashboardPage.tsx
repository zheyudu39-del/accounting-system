import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

import { apiGetMonthlyStats, apiGetSummaryStats, type MonthlyStatsItem, type SummaryStats } from '../api';
import { useAuth } from '../auth';
import { Card, ErrorAlert, Field, Input } from '../ui';
import { formatYuanWithUnit, minutesToHoursText, monthKeyNow, yearNow } from '../utils';

export default function DashboardPage() {
  const { token } = useAuth();

  const [month, setMonth] = useState<string>(monthKeyNow());
  const [year, setYear] = useState<number>(yearNow());

  const [summary, setSummary] = useState<SummaryStats | null>(null);
  const [monthly, setMonthly] = useState<MonthlyStatsItem[]>([]);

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
        const [summaryRes, monthlyRes] = await Promise.all([
          apiGetSummaryStats(t, month),
          apiGetMonthlyStats(t, year)
        ]);

        if (!ignore) {
          setSummary(summaryRes);
          setMonthly(monthlyRes.items);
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
  }, [token, month, year]);

  const chartData = useMemo(() => {
    return monthly.map((r) => ({
      month: r.month.slice(5),
      paid: r.paidCents / 100,
      expense: r.expenseCents / 100,
      net: r.netCents / 100
    }));
  }, [monthly]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card>
          <div className="text-sm text-slate-600">筛选</div>
          <div className="mt-3 grid grid-cols-1 gap-3">
            <Field label="月份">
              <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            </Field>
            <Field label="年份（趋势图）">
              <Input
                type="number"
                value={year}
                min={2000}
                max={2100}
                onChange={(e) => setYear(Number(e.target.value || yearNow()))}
              />
            </Field>
          </div>
        </Card>

        <Card className="md:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm text-slate-600">本月汇总</div>
              <div className="text-xl font-semibold text-slate-900 mt-1">{month}</div>
            </div>
          </div>

          {error ? <div className="mt-3"><ErrorAlert message={error} /></div> : null}

          <div className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">应收</div>
              <div className="text-slate-900 font-semibold mt-1">
                {summary ? formatYuanWithUnit(summary.receivableCents) : '-'}
              </div>
            </div>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">已收（按收款日期）</div>
              <div className="text-slate-900 font-semibold mt-1">
                {summary ? formatYuanWithUnit(summary.paidCents) : '-'}
              </div>
            </div>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">未收</div>
              <div className="text-slate-900 font-semibold mt-1">
                {summary ? formatYuanWithUnit(summary.outstandingCents) : '-'}
              </div>
            </div>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">支出</div>
              <div className="text-slate-900 font-semibold mt-1">
                {summary ? formatYuanWithUnit(summary.expenseCents) : '-'}
              </div>
            </div>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">净收入</div>
              <div className="text-slate-900 font-semibold mt-1">
                {summary ? formatYuanWithUnit(summary.netCents) : '-'}
              </div>
            </div>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-600">工时（按开始/结束）</div>
              <div className="text-slate-900 font-semibold mt-1">
                {summary ? minutesToHoursText(summary.workMinutes) : '-'}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="text-sm text-slate-500 mt-4">加载中...</div>
          ) : null}
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm text-slate-600">收入趋势（按收款月份）</div>
            <div className="text-base font-semibold text-slate-900 mt-1">{year} 年</div>
          </div>
        </div>

        <div className="mt-4" style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer>
            <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="paid" stroke="#0f172a" name="已收" strokeWidth={2} />
              <Line type="monotone" dataKey="expense" stroke="#ef4444" name="支出" strokeWidth={2} />
              <Line type="monotone" dataKey="net" stroke="#22c55e" name="净收入" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="text-xs text-slate-500 mt-2">
          说明：趋势图的“已收/净收入”按收款日期统计；“应收/未收”按干活开始日期统计。
        </div>
      </Card>
    </div>
  );
}
