'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { api, TodoGroup } from '@/lib/api';
import AppShell from '@/components/AppShell';

export default function DashboardPage() {
  const [groups, setGroups] = useState<TodoGroup[]>([]); const [error, setError] = useState('');
  const [search, setSearch] = useState(''); const [creating, setCreating] = useState(false); const [busy, setBusy] = useState(false);
  const reload = useCallback(() => api<{groups: TodoGroup[]}>('/groups').then((v) => setGroups(v.groups)).catch((e) => setError(e.message)), []);
  useEffect(() => { reload(); }, [reload]);
  const visible = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const matches = groups.filter((group) => group.title.toLocaleLowerCase().includes(query));
    if (!query) return matches;
    return matches.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }));
  }, [groups, search]);
  async function create(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const formElement=e.currentTarget; setBusy(true); setError(''); const form = new FormData(formElement); try { await api('/groups', { method: 'POST', body: JSON.stringify({ title: form.get('title'), description: form.get('description') }) }); setCreating(false); await reload(); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to create group'); } finally { setBusy(false); } }
  async function togglePin(group: TodoGroup) { try { await api(`/groups/${group._id}/pin`, { method: 'PATCH', body: JSON.stringify({ pinned: !group.pinned }) }); await reload(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to update pin'); } }
  const pinned = visible.filter((g) => g.pinned); const others = visible.filter((g) => !g.pinned);
  return <AppShell title="Your space"><div className="welcome-row"><div><p className="eyebrow"><span className="eyebrow-dot"/> A fresh page</p><h1>Your things,<br/><em>in their place.</em></h1><p className="subtle">A little structure makes room for a lot.</p></div><button onClick={() => setCreating(true)} className="button button-dark">＋ New group</button></div>
    <div className="toolbar"><label className="searchbox"><span>⌕</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a group…"/></label><span className="count-label">{search.trim() ? `${visible.length} matches` : `${groups.length} ${groups.length === 1 ? 'group' : 'groups'}`}</span></div>
    {error && <div className="notice error">{error}</div>}
    {creating && <form className="create-group" onSubmit={create}><div><b>A new little corner</b><p>Give this group a name to get started.</p></div><input autoFocus name="title" maxLength={100} required placeholder="Group name"/><input name="description" maxLength={1000} placeholder="A short description (optional)"/><div className="form-actions"><button type="button" className="button button-light" onClick={() => setCreating(false)}>Cancel</button><button disabled={busy} className="button button-dark">{busy ? 'Creating…' : 'Create group'}</button></div></form>}
    {pinned.length > 0 && <section className="group-section"><div className="section-heading"><h2><span className="pin-icon">⌖</span> Pinned</h2><span>{pinned.length}</span></div><div className="group-grid">{pinned.map((g) => <GroupCard key={g._id} group={g} onPin={() => togglePin(g)}/>)}</div></section>}
    <section className="group-section"><div className="section-heading"><h2>{pinned.length ? 'All groups' : 'Your groups'}</h2><span>{others.length}</span></div>{others.length > 0 ? <div className="group-grid">{others.map((g) => <GroupCard key={g._id} group={g} onPin={() => togglePin(g)}/>)}</div> : groups.length === 0 ? <div className="empty-state"><span>✳</span><h2>A little space to start</h2><p>Create your first group and collect the things you want to keep moving.</p><button onClick={() => setCreating(true)} className="button button-light">Create a group <span>↗</span></button></div> : visible.length === 0 && <p className="empty-filter">No groups match “{search}”.</p>}</section>
  </AppShell>;
}

function GroupCard({ group, onPin }: { group: TodoGroup; onPin: () => void }) {
  const completed = group.tasks.filter((t) => t.completed).length;
  return <article className="group-card"><div className="group-card-top"><span className="group-glyph">✳</span><button className={`icon-button ${group.pinned ? 'pinned' : ''}`} title={group.pinned ? 'Unpin group' : 'Pin group'} aria-label={group.pinned ? 'Unpin group' : 'Pin group'} onClick={onPin}>⌖</button></div><Link href={`/dashboard/groups/${group._id}`} className="group-card-link"><h3>{group.title}</h3><p>{group.description || 'A place for things to do.'}</p></Link><div className="group-card-footer"><span>{group.tasks.length} {group.tasks.length === 1 ? 'task' : 'tasks'} · {completed} done</span>{group.sourceGroup && <small>IMPORTED</small>}<Link href={`/dashboard/groups/${group._id}`} aria-label={`Open ${group.title}`}>↗</Link></div></article>;
}
