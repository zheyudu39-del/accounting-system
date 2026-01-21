import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { apiCreateContact, apiGetContact, apiUpdateContact } from '../api';
import { useAuth } from '../auth';
import { Button, Card, ErrorAlert, Field, Input, Textarea } from '../ui';

export default function ContactFormPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const params = useParams();
  const id = params.id;

  const editing = Boolean(id);

  const [name, setName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [wechat, setWechat] = useState<string>('');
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
          const res = await apiGetContact(t, id);
          if (ignore) return;

          setName(res.item.name || '');
          setPhone(res.item.phone || '');
          setWechat(res.item.wechat || '');
          setNote(res.item.note || '');
        } else {
          setName('');
          setPhone('');
          setWechat('');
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

    if (!name.trim()) {
      setError('请填写联系人姓名');
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        wechat: wechat.trim(),
        note: note.trim()
      };

      if (editing && id) {
        await apiUpdateContact(token, id, payload);
      } else {
        await apiCreateContact(token, payload);
      }

      navigate('/contacts', { replace: true });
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
            <div className="text-lg font-semibold text-slate-900">{editing ? '编辑联系人' : '新增联系人'}</div>
            <div className="text-sm text-slate-600 mt-1">电话/微信选填</div>
          </div>
          <Link to="/contacts" className="text-sm text-slate-700 underline">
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
            <Field label="姓名">
              <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </Field>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="电话">
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
              </Field>
              <Field label="微信">
                <Input value={wechat} onChange={(e) => setWechat(e.target.value)} />
              </Field>
            </div>

            <Field label="备注">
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
