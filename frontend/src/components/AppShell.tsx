'use client';

import Link from 'next/link';
import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useTheme } from '@/components/ThemeProvider';
import ProfileAvatar from '@/components/ProfileAvatar';

type Profile = { id: string; username: string; email: string; displayName?: string; profilePicture?: string };

export default function AppShell({ children, title = 'Your space' }: { children: ReactNode; title?: string }) {
  const router = useRouter(); const path = usePathname();
  const [user, setUser] = useState<Profile | null>(null);
  const [open, setOpen] = useState(false);
  const { resolved, toggle } = useTheme();
  useEffect(() => {
    api<{user: Profile}>('/auth/me').then((v) => setUser(v.user)).catch(() => router.replace('/login'));
    const update = (event: Event) => setUser((event as CustomEvent<Profile>).detail);
    window.addEventListener('work-log-profile-updated', update);
    return () => window.removeEventListener('work-log-profile-updated', update);
  }, [router]);
  async function logout() { try { await api('/auth/logout', { method: 'POST' }); } finally { router.replace('/login'); } }
  return <div className="app-layout">
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <Link className="brand sidebar-brand" href="/dashboard"><span className="brand-mark">N</span> Work Log</Link>
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav">
        <Link className={path === '/dashboard' ? 'active' : ''} href="/dashboard"><span>⌂</span> All groups</Link>
        <Link className={path === '/dashboard/history' ? 'active' : ''} href="/dashboard/history"><span>◷</span> Activity</Link>
        <Link className={path === '/dashboard/settings' ? 'active' : ''} href="/dashboard/settings"><span>⚙</span> Settings</Link>
      </nav>
      <div className="sidebar-bottom"><div className="profile"><ProfileAvatar picture={user?.profilePicture} fallback={(user?.displayName || user?.username)?.[0]?.toUpperCase() || '·'}/><div><b>{user?.displayName || user?.username || 'Loading…'}</b><small>{user?.email || ' '}</small></div><button aria-label="Log out" onClick={logout} title="Log out">↗</button></div></div>
    </aside>
    {open && <button className="mobile-scrim" onClick={() => setOpen(false)} aria-label="Close menu"/>}
    <main className="main-area"><header className="page-header"><button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle menu">☰</button><span>{title}</span><button className="theme-toggle" onClick={toggle} aria-label={`Switch theme; current theme is ${resolved}`} title={`Switch to ${resolved === 'dark' ? 'day' : 'night'} theme`}>{resolved === 'dark' ? '☀' : '☾'}</button><Link className="header-user" href="/dashboard/settings"><ProfileAvatar picture={user?.profilePicture} fallback={(user?.displayName || user?.username)?.[0]?.toUpperCase() || '·'}/><span>{user?.displayName || user?.username || ''}</span></Link></header><div className="page-content">{children}</div></main>
  </div>;
}
