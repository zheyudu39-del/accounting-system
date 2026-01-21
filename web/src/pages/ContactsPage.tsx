import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { apiDeleteContact, apiListContacts, type Contact } from '../api';
import { useAuth } from '../auth';
import { Button, Card, ErrorAlert, Field, Input } from '../ui';

export default function ContactsPage() {
  const { token } = useAuth();

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [query, setQuery] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      const res = await apiListContacts(token);
      setContacts(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, [token]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;

    return contacts.filter((c) => {
      const hay = `${c.name} ${c.phone} ${c.wechat} ${c.note}`.toLowerCase();
      return hay.includes(q);
    });
  }, [contacts, query]);

  async function onDelete(c: Contact) {
    if (!token) return;
    if (!window.confirm(`确定删除联系人“${c.name}”吗？`)) return;

    try {
      await apiDeleteContact(token, c.id);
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
            <div className="text-lg font-semibold text-slate-900">联系人</div>
            <div className="text-sm text-slate-600 mt-1">用于快速选择雇主/欠款人</div>
          </div>
          <Link to="/contacts/new" className="px-3 py-2 rounded-md bg-slate-900 text-white text-sm">
            新增联系人
          </Link>
        </div>

        {error ? (
          <div className="mt-3">
            <ErrorAlert message={error} />
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="搜索">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="姓名/电话/微信/备注" />
          </Field>
          <div className="text-sm text-slate-600 flex items-end">共 {filtered.length} 条</div>
        </div>
      </Card>

      {loading ? <div className="text-sm text-slate-500">加载中...</div> : null}

      {filtered.length === 0 && !loading ? (
        <Card>
          <div className="text-sm text-slate-600">暂无联系人</div>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-3">
        {filtered.map((c) => (
          <Card key={c.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-slate-900 font-semibold truncate">{c.name}</div>
                <div className="text-sm text-slate-600 mt-1">电话：{c.phone || '-'}</div>
                <div className="text-sm text-slate-600 mt-1">微信：{c.wechat || '-'}</div>
                <div className="text-sm text-slate-600 mt-1 break-words">备注：{c.note || '-'}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to={`/contacts/${c.id}/edit`}
                  className="px-3 py-2 rounded-md bg-slate-100 text-slate-900 text-sm"
                >
                  编辑
                </Link>
                <Button variant="danger" onClick={() => void onDelete(c)}>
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
