import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, MailCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth';

export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await resetPassword(email);
    setBusy(false);
    if (err) setError(err);
    else setSent(true);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-white px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-sm"
      >
        {sent ? (
          <div className="text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <MailCheck className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-semibold text-neutral-900">Check your inbox</h2>
            <p className="text-sm text-neutral-500 mt-2">If an account exists for {email}, a password reset link has been sent.</p>
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-semibold text-neutral-900 tracking-tight">Reset password</h2>
            <p className="text-sm text-neutral-500 mt-1.5 mb-8">Enter your email and we'll send you a reset link.</p>
            <form onSubmit={submit} className="space-y-4">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full h-11 rounded-xl border border-neutral-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition"
              />
              {error && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">{error}</p>}
              <button type="submit" disabled={busy}
                className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center justify-center transition disabled:opacity-60">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send reset link'}
              </button>
            </form>
          </>
        )}
        <p className="text-sm text-neutral-500 mt-6 text-center">
          <Link to="/login" className="text-blue-600 hover:underline">Back to sign in</Link>
        </p>
      </motion.div>
    </div>
  );
}
