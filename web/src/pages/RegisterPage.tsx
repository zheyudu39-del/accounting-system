import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRegister } from '../api';
import { useAuth } from '../auth';
import { Button, Card, ErrorAlert, Field, Input } from '../ui';

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await apiRegister(username.trim(), password);
      login(res.token);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : '注册失败');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <div className="text-xl font-semibold text-slate-900">注册</div>
        <div className="text-sm text-slate-600 mt-1">建议设置一个只你自己知道的密码</div>

        <form className="mt-4 flex flex-col gap-3" onSubmit={onSubmit}>
          {error ? <ErrorAlert message={error} /> : null}

          <Field label="用户名（至少 3 位）">
            <Input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
          </Field>

          <Field label="密码（至少 6 位）">
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>

          <Button type="submit" disabled={loading || username.trim().length < 3 || password.length < 6}>
            {loading ? '注册中...' : '注册并登录'}
          </Button>

          <div className="text-sm text-slate-600">
            已有账号？<Link className="text-slate-900 underline" to="/login">去登录</Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
