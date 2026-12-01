'use client';

import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import ProfileAvatar from '@/components/ProfileAvatar';
import { ThemePreference, useTheme } from '@/components/ThemeProvider';
import { api } from '@/lib/api';

type Session = { id: string; device: string; expiresAt: string; current: boolean };
type Incoming = { id: string; group: { title: string; description: string; taskCount: number }; sharedBy: string; createdAt: string };
type Profile = { id: string; username: string; email: string; displayName: string; phone: string; about: string; profilePicture: string };

export default function SettingsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [shares, setShares] = useState<Incoming[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [draftPicture, setDraftPicture] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { preference, setPreference } = useTheme();

  const reload = useCallback(async () => {
    setError('');
    try {
      const [sessionResult, shareResult, profileResult] = await Promise.all([
        api<{ sessions: Session[] }>('/auth/sessions'),
        api<{ shares: Incoming[] }>('/shares/incoming'),
        api<{ user: Profile }>('/auth/me'),
      ]);
      setSessions(sessionResult.sessions);
      setShares(shareResult.shares);
      setProfile(profileResult.user);
      setDraftPicture(undefined);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load settings'); }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void reload(); }, 80);
    };
    void reload();
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [reload]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    const fields = new FormData(event.currentTarget);
    setSaving(true); setError(''); setNotice('');
    try {
      const result = await api<{ user: Profile }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: fields.get('displayName'),
          phone: fields.get('phone'),
          about: fields.get('about'),
          ...(draftPicture === undefined ? {} : { profilePicture: draftPicture }),
        }),
      });
      setProfile(result.user); setDraftPicture(undefined); setNotice('Your profile was saved.');
      window.dispatchEvent(new CustomEvent('work-log-profile-updated', { detail: result.user }));
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save your profile'); }
    finally { setSaving(false); }
  }

  async function choosePicture(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/')) { setError('Choose an image file.'); return; }
    if (file.size > 12 * 1024 * 1024) { setError('Choose an image smaller than 12 MB.'); return; }
    try {
      const bitmap = await createImageBitmap(file);
      const side = Math.min(bitmap.width, bitmap.height);
      const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Your browser could not prepare this image.');
      context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 512, 512);
      bitmap.close();
      const image = canvas.toDataURL('image/jpeg', 0.82);
      if (image.length > 700000) throw new Error('This image could not be reduced enough. Try a smaller picture.');
      setDraftPicture(image);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load this image.'); }
  }

  async function revoke(id: string) {
    if (!window.confirm('Log out this device? It will need to sign in again.')) return;
    try { await api(`/auth/sessions/${id}`, { method: 'DELETE' }); setNotice('Device session ended.'); await reload(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to end session'); }
  }

  async function logoutAll() {
    if (!window.confirm('Log out from every device, including this one?')) return;
    try { await api('/auth/logout-all', { method: 'POST' }); router.replace('/login'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to log out'); }
  }

  async function importShare(id: string) {
    try { await api(`/shares/import/${id}`, { method: 'POST' }); setNotice('A private copy was added to your groups.'); await reload(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to import group'); }
  }

  const shownPicture = draftPicture === undefined ? profile?.profilePicture : draftPicture;

  return <AppShell title="Settings">
    <div className="simple-heading"><p className="eyebrow"><span className="eyebrow-dot"/> YOUR ACCOUNT</p><h1>Settings<br/><em>& profile.</em></h1><p className="subtle">Make Work Log feel like yours and manage your account.</p></div>
    {error && <div className="notice error" role="alert">{error}</div>}{notice && <div className="notice success" role="status">{notice}</div>}

    <section className="settings-section profile-settings">
      <div className="section-heading"><div><h2>Personal information</h2><p>Choose a photo and the name people see on your profile.</p></div></div>
      {profile && <form className="profile-editor" onSubmit={saveProfile}>
        <div className="photo-editor"><ProfileAvatar picture={shownPicture} fallback={(profile.displayName || profile.username).slice(0, 1).toUpperCase()} className="profile-avatar-large"/><div><b>Profile photo</b><p>Square JPG, PNG, or WebP images work best.</p><div className="photo-actions"><button type="button" className="button button-light button-small" onClick={() => fileInput.current?.click()}>Change photo</button>{shownPicture && <button type="button" className="text-button danger-text" onClick={() => setDraftPicture(null)}>Remove</button>}</div><input ref={fileInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePicture}/></div></div>
        <div className="profile-fields">
          <label>Display name<input name="displayName" maxLength={60} defaultValue={profile.displayName} placeholder={profile.username}/></label>
          <label>Phone number<input name="phone" type="tel" maxLength={32} defaultValue={profile.phone} placeholder="Add a phone number" autoComplete="tel"/></label>
          <label className="profile-about">About<textarea name="about" maxLength={160} defaultValue={profile.about} placeholder="A little about you" rows={3}/><small>Up to 160 characters</small></label>
          <label>Username<input value={profile.username} readOnly/></label>
          <label>Email address<input value={profile.email} readOnly/></label>
        </div>
        <div className="profile-save"><button className="button button-dark" disabled={saving}>{saving ? 'Saving…' : 'Save profile'} <span>↗</span></button></div>
      </form>}
    </section>

    <section className="settings-section theme-settings"><div className="section-heading"><div><h2>Appearance</h2><p>System is the default and follows your computer’s day or night setting.</p></div></div><label className="theme-select-label">Theme<select value={preference} onChange={(event)=>setPreference(event.target.value as ThemePreference)}><option value="system">System default</option><option value="light">Day</option><option value="dark">Night</option></select></label></section>

    <section className="settings-section"><div className="section-heading"><div><h2>Active devices</h2><p>{sessions.length} of 3 active devices. Logging out frees a slot; a later login counts as one active device.</p></div><button className="text-button danger-text" onClick={logoutAll}>Log out all devices</button></div><div className="settings-list">{sessions.map((s)=><article className="session-row" key={s.id}><span className="session-icon">▣</span><div><b>{s.device}{s.current&&<small className="current-badge">THIS DEVICE</small>}</b><small>Expires {new Date(s.expiresAt).toLocaleString()}</small></div>{!s.current&&<button className="text-button" onClick={()=>revoke(s.id)}>Log out</button>}</article>)}</div></section>

    <section className="settings-section"><div className="section-heading"><div><h2>Shared with you</h2><p>Importing creates an independent copy in your account.</p></div></div>{shares.length ? <div className="settings-list">{shares.map(s=><article className="session-row" key={s.id}><span className="group-glyph">✳</span><div><b>{s.group.title}</b><p>{s.group.taskCount} tasks · Shared by {s.sharedBy}</p><small>{s.group.description||'You can edit this copy freely.'}</small></div><button className="button button-dark button-small" onClick={()=>importShare(s.id)}>Import</button></article>)}</div>:<p className="empty-filter">No groups have been shared with you yet.</p>}</section>
  </AppShell>;
}
