import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Brain, CheckCircle2, Loader2, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const { login, signup } = useAuth();

  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'student',
    specialization: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const performLogin = async (email, password) => {
    setError('');
    setLoading(true);

    try {
      const authenticatedUser = await login(email, password);
      const authenticatedRole = authenticatedUser.role;
      setToast({ type: 'success', message: `Welcome back, ${authenticatedRole === 'student' ? 'Student' : 'Counsellor'}!` });

      if (authenticatedRole === 'student') {
        navigate('/chat');
      } else {
        navigate('/counsellor-dashboard');
      }
    } catch (err) {
      const message = err.response?.status === 429
        ? 'Too many sign-in attempts. Please wait a moment and try again.'
        : 'Unable to sign in. Please check your credentials and try again.';
      setToast({ type: 'error', message });
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (mode === 'signup') {
      setError('');
      setLoading(true);
      try {
        const authenticatedUser = await signup({
          full_name: form.fullName,
          email: form.email,
          password: form.password,
          role: form.role,
          specialization: form.role === 'counsellor' ? form.specialization : null,
        });
        setToast({ type: 'success', message: 'Account created successfully.' });
        navigate(authenticatedUser.role === 'student' ? '/chat' : '/counsellor-dashboard');
      } catch (err) {
        setToast({ type: 'error', message: err.response?.data?.detail || 'Unable to create account.' });
        setError(err.response?.data?.detail || 'Unable to create account.');
      } finally {
        setLoading(false);
      }
      return;
    }
    await performLogin(form.email, form.password);
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-10 text-white">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 shadow-lg shadow-blue-500/20">
            <Brain className="h-7 w-7" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">MindCampus</h1>
          <p className="mt-2 text-sm text-slate-300">Wellness support for every step</p>
        </div>

        <form key={mode} onSubmit={handleSubmit} autoComplete={mode === 'signup' ? 'off' : 'on'} className="space-y-5">
          {mode === 'signup' && (
            <>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
                <input
                  type="text"
                  name="fullName"
                  value={form.fullName}
                  onChange={handleChange}
                  placeholder="Full name"
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  required
                  className="w-full rounded-2xl border border-slate-700 bg-slate-950/60 py-3 pl-11 pr-4 text-sm text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Account type</label>
                <select
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                  className="w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-3 text-sm text-white focus:border-blue-400 focus:outline-none"
                >
                  <option value="student">Student</option>
                  <option value="counsellor">Counsellor</option>
                </select>
              </div>

              {form.role === 'counsellor' && (
                <div>
                  <input
                    type="text"
                    name="specialization"
                    value={form.specialization}
                    onChange={handleChange}
                    placeholder="Specialization (e.g., Anxiety & Academic Burnout)"
                    maxLength={120}
                    required
                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
                  />
                </div>
              )}
            </>
          )}

          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="Email address"
              autoComplete={mode === 'signup' ? 'off' : 'email'}
              required
              className="w-full rounded-2xl border border-slate-700 bg-slate-950/60 py-3 pl-11 pr-4 text-sm text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
            />
          </div>

          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Password"
              minLength={8}
              maxLength={72}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
              className="w-full rounded-2xl border border-slate-700 bg-slate-950/60 py-3 pl-11 pr-4 text-sm text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500 px-4 py-3 font-semibold text-white shadow-lg shadow-indigo-500/25 transition-transform hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {mode === 'signup' ? 'Creating account...' : 'Signing in...'}
              </>
            ) : (
              <>
                {mode === 'signup' ? 'Create account' : 'Continue'}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === 'login' ? 'signup' : 'login');
            setForm({
              fullName: '',
              email: '',
              password: '',
              role: 'student',
              specialization: '',
            });
            setError('');
          }}
          className="mt-5 w-full text-center text-sm text-sky-300 hover:text-sky-200"
        >
          {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
        </button>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          Secure, private, and role-aware access
        </div>
      </div>

      {toast && (
        <div className="pointer-events-none absolute bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl border border-slate-700 bg-slate-900/90 px-4 py-3 shadow-2xl shadow-slate-950/50">
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
          ) : (
            <ShieldCheck className="h-5 w-5 text-red-400" />
          )}
          <span className="text-sm text-slate-100">{toast.message}</span>
        </div>
      )}
    </div>
  );
}