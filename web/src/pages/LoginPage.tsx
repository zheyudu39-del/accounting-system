import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiLogin } from '../api';
import { useAuth } from '../auth';
import { Button, Card, ErrorAlert, Field, Input } from '../ui';

export default function LoginPage() {
  const { token, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as any)?.from || '/dashboard';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (token) {
    navigate('/dashboard', { replace: true });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await apiLogin(username.trim(), password);
      login(res.token);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <div className="text-xl font-semibold text-slate-900">登录</div>
        <div className="text-sm text-slate-600 mt-1">手机/电脑都能用，登录后数据自动同步</div>

        <form className="mt-4 flex flex-col gap-3" onSubmit={onSubmit}>
          {error ? <ErrorAlert message={error} /> : null}

          <Field label="用户名">
            <Input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
          </Field>

          <Field label="密码">
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>

          <Button type="submit" disabled={loading || !username.trim() || !password.trim()}>
            {loading ? '登录中...' : '登录'}
          </Button>

          <div className="text-sm text-slate-600">
            没有账号？<Link className="text-slate-900 underline" to="/register">注册</Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
