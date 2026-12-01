'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [registered, setRegistered] = useState(false);
  useEffect(() => { setRegistered(new URLSearchParams(window.location.search).has('registered')); }, []);
  function nextPath() { const value = new URLSearchParams(window.location.search).get('next'); return value?.startsWith('/') && !value.startsWith('//') ? value : null; }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setBusy(true);
    const values = Object.fromEntries(new FormData(e.currentTarget));
    try {
       console.log("authentication initiated")
      if (isRegister) await api('/auth/register', { method: 'POST', body: JSON.stringify(values) });
      else await api('/auth/login', { method: 'POST', body: JSON.stringify(values) });
      const next = nextPath();
      if (isRegister) { router.push(next ? `/login?registered=1&next=${encodeURIComponent(next)}` : '/login?registered=1'); return; }
      router.push(next || '/dashboard');
    } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  return <main className="auth-page">
    <Link className="brand auth-brand" href="/"><span className="brand-mark">N</span> Work Log</Link>
    <section className="auth-card">
      <p className="eyebrow"><span className="eyebrow-dot"/>{isRegister ? 'A calmer place to begin' : 'Welcome back'}</p>
      <h1>{isRegister ? <>Make room for<br/><em>what matters.</em></> : <>Good to see<br/><em>you again.</em></>}</h1>
      <p className="auth-intro">{isRegister ? 'Create your free account and gather your tasks in one thoughtful space.' : 'Sign in to pick up right where you left off.'}</p>
      {registered && <div className="notice success">Your account is ready. Sign in to continue.</div>}
      <form className="auth-form" onSubmit={submit}>
        {isRegister && <label>Username<input name="username" autoComplete="username" minLength={3} maxLength={30} pattern="[A-Za-z0-9_]+" required placeholder="e.g. alex_morgan"/></label>}
        {isRegister ? <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required placeholder="you@example.com"/></label> : <label>Email or username<input name="identifier" autoComplete="username" required placeholder="you@example.com"/></label>}
        <label>Password<input name="password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 10 : 1} maxLength={128} required placeholder={isRegister ? 'At least 10 characters' : 'Your password'}/></label>
        {error && <div className="notice error" role="alert">{error}</div>}
        <button className="button button-dark auth-submit" disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'} <span>↗</span></button>
      </form>
      <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to Work Log?'} <Link href={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link></p>
      <p className="auth-back"><Link href="/">← Back to home</Link></p>
    </section>
  </main>;
}
