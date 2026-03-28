import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff, Zap } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const { setToken, setUser } = useAuthStore();
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { isSubmitting } } = useForm();

  const onSubmit = async ({ username, password }) => {
    setError('');
    try {
      const { data } = await api.post('/auth/login', { username, password });
      setToken(data.access_token);
      setUser(data.user);
      toast.success(`Welcome, ${data.user.username}!`);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid credentials');
    }
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-brand to-accent-orange mb-4 shadow-lg shadow-brand/30">
            <Zap className="w-7 h-7 text-black" />
          </div>
          <h1 className="font-display text-3xl font-bold text-white tracking-widest">GAME SOLUTIONS</h1>
          <p className="text-slate-500 text-sm mt-1">Management System</p>
        </div>

        <div className="bg-surface-card border border-border rounded-2xl p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="form-label">Username</label>
              <input
                type="text"
                autoComplete="username"
                className="form-input"
                placeholder="Enter your username"
                {...register('username', { required: true })}
              />
            </div>

            <div>
              <label className="form-label">Password</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="form-input pr-10"
                  placeholder="Enter your password"
                  {...register('password', { required: true })}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-accent-red/10 border border-accent-red/30 text-accent-red text-sm rounded-lg px-4 py-3">
                {error}
              </div>
            )}

            <button type="submit" className="btn-primary w-full justify-center py-3" disabled={isSubmitting}>
              {isSubmitting ? (
                <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              ) : 'SIGN IN'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-600 mt-6">Game Solutions v2.0 · Mozambique</p>
      </div>
    </div>
  );
}
