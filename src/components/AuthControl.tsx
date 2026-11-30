import { useState, type FormEvent } from 'react';
import { friendlyAuthError, useAuth } from '../hooks/useAuth.tsx';

type Mode = 'login' | 'register' | 'reset';

function AuthDialog({ onClose, required = false }: { onClose(): void; required?: boolean }) {
  const { configured, register, login, loginWithGoogle, resetPassword, user } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'register') {
        await register(email, password);
        setNotice('Account created. Check your inbox for the email verification link.');
      } else if (mode === 'login') {
        await login(email, password);
        onClose();
      } else {
        await resetPassword(email);
        setNotice('If an account exists for that email, Firebase has sent a password reset link.');
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    setError('');
    try {
      await loginWithGoogle();
      onClose();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  const title = mode === 'register' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Welcome back';
  const subtitle = mode === 'register'
    ? 'Save your watchlists and chart setup across devices.'
    : mode === 'reset'
      ? 'We’ll email you a link to choose a new password.'
      : 'Sign in to continue to your market workspace.';
  return (
    <div className="welcome-backdrop auth-backdrop" onMouseDown={(e) => { if (!required && e.target === e.currentTarget) onClose(); }}>
      <section className="welcome auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        {!required && <button className="icon-btn welcome-x" onClick={onClose} aria-label="Close sign-in dialog">×</button>}
        <div className="auth-brand" aria-label="StockMarketView">
          <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="12" width="4" height="12" rx="1" /><rect x="14" y="6" width="4" height="18" rx="1" /><rect x="23" y="15" width="4" height="9" rx="1" /><path d="M7 10v2M7 24v3M16 3v3M16 24v2M25 12v3M25 24v3" /></svg>
          <span>StockMarket<span>View</span></span>
        </div>
        <h2 id="auth-title">{title}</h2>
        <p className="welcome-lead">{subtitle}</p>
        {!configured && <p className="auth-message error">Firebase web app configuration is missing. Add the values from Firebase Console to <code>.env.local</code> and restart the dev server.</p>}
        {error && <p className="auth-message error" role="alert">{error}</p>}
        {notice && <p className="auth-message success" role="status">{notice}</p>}
        {user && <p className="auth-message">Signed in as {user.email}. You can close this dialog.</p>}
        {mode !== 'reset' && <button type="button" className="btn auth-google" disabled={busy || !configured} onClick={() => void google()}><span aria-hidden>G</span> Continue with Google</button>}
        {mode !== 'reset' && <div className="auth-divider"><span>or continue with email</span></div>}
        <form className="auth-form" onSubmit={(e) => void submit(e)}>
          <label>Email<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          {mode !== 'reset' && <label>Password<div className="auth-password-wrap">
            <input id="auth-password" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
            <button className="auth-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} aria-controls="auth-password" onClick={() => setShowPassword((visible) => !visible)}>
              {showPassword ? (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5.5 0 9 7 9 7a15 15 0 0 1-3.1 3.8M6.2 6.2C3.9 7.7 3 12 3 12s3.5 7 9 7a10.7 10.7 0 0 0 4-.8" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7Z" /><circle cx="12" cy="12" r="2.5" /></svg>
              )}
            </button>
          </div></label>}
          <button className="btn primary auth-submit" type="submit" disabled={busy || !configured}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}</button>
        </form>
        {mode === 'login' && <button className="auth-link" type="button" onClick={() => { setError(''); setNotice(''); setMode('reset'); }}>Forgot password?</button>}
        <div className="auth-footer">
          {mode === 'register' ? <>Already registered? <button className="auth-link" onClick={() => { setMode('login'); setNotice(''); }}>Sign in</button></> : mode === 'reset' ? <button className="auth-link" onClick={() => { setMode('login'); setNotice(''); }}>Back to sign in</button> : <>New here? <button className="auth-link" onClick={() => { setMode('register'); setNotice(''); }}>Create an account</button></>}
        </div>
      </section>
    </div>
  );
}

/** Initial sign-in scene. It stays mounted until Firebase reports an authenticated user. */
export function AuthGate() {
  return <AuthDialog onClose={() => undefined} required />;
}

export function AuthControl() {
  const { user, backendUser, backendError, loading, configured, sendVerification, refreshAccount, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function resendVerification() {
    setError('');
    setMessage('');
    try {
      await sendVerification();
      setMessage('Verification email sent.');
    } catch (err) {
      setError(friendlyAuthError(err));
    }
  }

  async function refreshVerification() {
    setError('');
    setMessage('');
    try {
      await refreshAccount();
      setMessage('Account status refreshed.');
    } catch (err) {
      setError(friendlyAuthError(err));
    }
  }

  async function signOut() {
    setError('');
    try {
      await logout();
      setOpen(false);
    } catch (err) {
      setError(friendlyAuthError(err));
    }
  }

  return <>
    {user ? <div className="auth-account-wrap">
      <button className="auth-trigger" onClick={() => setOpen((v) => !v)} aria-expanded={open} title={user.email ?? 'Account'}>
        <span className="auth-avatar">{(user.displayName || user.email || 'A').slice(0, 1).toUpperCase()}</span><span className="auth-trigger-label">Account</span>
      </button>
      {open && <div className="auth-popover" role="dialog" aria-label="Account">
        <strong>{backendUser?.displayName || user.displayName || user.email}</strong>
        {backendUser?.uid && <small>UID: {backendUser.uid}</small>}
        {backendError && <p className="auth-message error">{backendError}</p>}
        {!user.emailVerified && user.providerData.some((p) => p.providerId === 'password') && <div className="auth-verify"><span>Email not verified.</span><button className="auth-link" onClick={() => void resendVerification()}>Resend link</button><button className="auth-link" onClick={() => void refreshVerification()}>I verified it</button></div>}
        {message && <p className="auth-message success">{message}</p>}{error && <p className="auth-message error">{error}</p>}
        <button className="btn auth-signout" onClick={() => void signOut()}>Sign out</button>
      </div>}
    </div> : <button className="auth-trigger" onClick={() => setDialog(true)} disabled={loading} title={configured ? 'Sign in or create an account' : 'Firebase configuration required'}>
      <span className="auth-trigger-label">{loading ? 'Loading…' : 'Sign in'}</span>
    </button>}
    {dialog && <AuthDialog onClose={() => setDialog(false)} />}
  </>;
}
