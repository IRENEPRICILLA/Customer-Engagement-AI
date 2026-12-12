import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BarChart3, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await signIn(email, password);
    setBusy(false);
    if (err) setError(err);
    else navigate('/dashboard');
  };

  return (
    <div className="min-h-screen flex bg-white">
      <div className="hidden lg:flex flex-1 bg-neutral-50 flex-col justify-center px-16 border-r border-neutral-200/60">
        <div className="flex items-center gap-2.5 mb-8">
          <div className="w-10 h-10 rounded-2xl bg-blue-600 flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-semibold text-neutral-900">Pulse Intelligence</span>
        </div>
        <h1 className="text-4xl font-semibold text-neutral-900 leading-tight tracking-tight max-w-md">
          Customer engagement analytics, powered by AI.
        </h1>
        <p className="text-neutral-500 mt-4 max-w-md leading-relaxed">
          Unify calls, WhatsApp conversations and workflows into one clear picture — what happened, why it happened, and what to do next.
        </p>
      </div>
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-sm"
        >
          <h2 className="text-2xl font-semibold text-neutral-900 tracking-tight">Sign in</h2>
          <p className="text-sm text-neutral-500 mt-1.5 mb-8">Welcome back. Enter your details to continue.</p>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-neutral-700 mb-1.5">Email</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full h-11 rounded-xl border border-neutral-300 px-3.5 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition"
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-neutral-700 mb-1.5">Password</label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 rounded-xl border border-neutral-300 px-3.5 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition"
              />
            </div>
            {error && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Sign in <ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>
          <div className="flex items-center justify-between mt-6 text-sm">
            <Link to="/forgot-password" className="text-blue-600 hover:underline">Forgot password?</Link>
            <Link to="/register" className="text-blue-600 hover:underline">Create account</Link>
          </div>
          <div className="mt-8 bg-neutral-50 border border-neutral-200/70 rounded-2xl p-4 text-xs text-neutral-600 space-y-1.5">
            <p className="font-medium text-neutral-800">Demo accounts (password: Demo1234!)</p>
            <p>admin@demo.io — full access</p>
            <p>manager@demo.io — analytics &amp; reports</p>
            <p>employee@demo.io — assigned work only</p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
