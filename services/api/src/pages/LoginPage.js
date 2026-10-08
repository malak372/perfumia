import { useState } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail, Sparkles } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { useAuth } from '../features/auth/AuthContext';
import { getApiError } from '../system/apiError';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      const target = location.state?.from?.pathname || '/admin';
      navigate(target, { replace: true });
    } catch (err) {
      setError(getApiError(err, err.message || 'Could not sign in.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-card">
      <div className="login-brand-mobile"><div className="brand-mark"><Sparkles size={18} /></div><strong>PERFUMIA</strong></div>
      <p className="eyebrow">ADMINISTRATOR ACCESS</p>
      <h2>Welcome back.</h2>
      <p className="muted">Sign in with an administrator account to open the PERFUMIA control center.</p>

      <form onSubmit={submit} className="form-stack">
        <label className="field">
          <span>Email address</span>
          <div className="input-with-icon"><Mail size={17} /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="admin@perfumia.com" /></div>
        </label>
        <label className="field">
          <span>Password</span>
          <div className="input-with-icon"><LockKeyhole size={17} /><input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" placeholder="Enter your password" /><button type="button" className="password-toggle" onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
        </label>
        {error ? <div className="inline-error">{error}</div> : null}
        <Button type="submit" className="full-width" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to dashboard'}</Button>
      </form>
      <p className="login-note">Only accounts with the <strong>ADMIN</strong> role are allowed.</p>
    </div>
  );
}
