import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth';

export default function AuthCallbackPage() {
  const [params] = useSearchParams();
  const { login } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    const token = params.get('token');
    if (!token) { navigate('/login'); return; }
    localStorage.setItem('token', token);
    api.get('/users/me').then(({ data }) => {
      login(token, data);
      navigate('/');
    }).catch(() => navigate('/login'));
  }, []);

  return <div className="flex items-center justify-center h-screen text-gray-400 text-sm">Signing you in…</div>;
}
