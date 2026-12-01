'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api, TodoGroup, TodoTask } from '@/lib/api';
import AppShell from '@/components/AppShell';

type ActiveShare = { id: string; type: 'link' | 'member'; recipient: { username: string; email: string } | null; expiresAt: string | null; createdAt: string };

function getPublicAppUrl() {
  const candidate = process.env.NEXT_PUBLIC_APP_URL?.trim() || window.location.origin;
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    const localHost = host === 'localhost' || host === '::1' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    return url.protocol === 'https:' && !localHost ? url.origin : null;
  } catch { return null; }
}

export default function GroupPage() {
  const { id } = useParams<{id: string}>(); const router = useRouter();
  const [group, setGroup] = useState<TodoGroup | null>(null); const [error, setError] = useState(''); const [title, setTitle] = useState(''); const [description,setDescription]=useState('');
  const [shareId, setShareId] = useState(''); const [shareLink, setShareLink] = useState(''); const [busy, setBusy] = useState(false); const [shareNotice, setShareNotice] = useState('');
  const reload = useCallback(() => api<{group: TodoGroup}>(`/groups/${id}`).then(({group: g}) => { setGroup(g); setTitle(g.title); setDescription(g.description||''); }).catch((e) => setError(e.message)), [id]);
  const [activeShares,setActiveShares] = useState<ActiveShare[]>([]);
  const reloadShares = useCallback(() => api<{shares:ActiveShare[]}>(`/shares/groups/${id}`).then(v=>setActiveShares(v.shares)).catch(()=>{}),[id]);
  useEffect(() => { reload(); reloadShares(); }, [reload,reloadShares]);
  async function addTask(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const formElement=e.currentTarget; const f = new FormData(formElement); setBusy(true); try { await api(`/groups/${id}/tasks`, { method: 'POST', body: JSON.stringify({ title: f.get('title'), description: f.get('description') }) }); formElement.reset(); await reload(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to add task'); } finally { setBusy(false); } }
  async function updateTask(task: TodoTask, patch: Partial<TodoTask>) { try { await api(`/groups/${id}/tasks/${task._id}`, { method: 'PATCH', body: JSON.stringify(patch) }); await reload(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to update task'); } }
  async function removeTask(task: TodoTask) { if (!window.confirm(`Delete “${task.title}”?`)) return; try { await api(`/groups/${id}/tasks/${task._id}`, { method: 'DELETE' }); await reload(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to delete task'); } }
  async function saveTitle(e: FormEvent) { e.preventDefault(); try { await api(`/groups/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) }); await reload(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to rename group'); } }
  async function saveDescription(e: FormEvent) { e.preventDefault(); try { await api(`/groups/${id}`, { method: 'PATCH', body: JSON.stringify({ description }) }); await reload(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save description'); } }
  async function deleteGroup() { if (!group || !window.confirm(`Delete “${group.title}” and its tasks?`)) return; try { await api(`/groups/${id}`, { method: 'DELETE' }); router.replace('/dashboard'); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to delete group'); } }
  async function shareUser(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const form = e.currentTarget; const f = new FormData(form); try { await api(`/shares/groups/${id}/users`, { method: 'POST', body: JSON.stringify({ identifier: f.get('identifier') }) }); setShareId(''); form.reset(); setError(''); setShareNotice('Group shared. The recipient can import their own copy from Settings.'); await reloadShares(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to share'); } }
  async function makeLink() {
    const publicUrl = getPublicAppUrl();
    if (!publicUrl) {
      setError('To create a link anyone can open, deploy Work Log with an HTTPS address and set NEXT_PUBLIC_APP_URL to that address.');
      return;
    }
    setError('');
    try {
      const result = await api<{share: {id: string; token: string}}>(`/shares/groups/${id}/links`, { method: 'POST', body: JSON.stringify({}) });
      const url = new URL('/import', publicUrl); url.searchParams.set('token', result.share.token);
      setShareId(result.share.id); setShareLink(url.toString()); setShareNotice('Public link ready. Copy it to share an independent copy.'); await reloadShares();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to create share link'); }
  }
  async function copyShareLink() {
    if (!shareLink) return;
    try { await navigator.clipboard.writeText(shareLink); setShareNotice('Public share link copied.'); }
    catch { setShareNotice('Copy was blocked by the browser. Select the link below and copy it.'); }
  }
  async function revokeShare(targetId:string) { if(!window.confirm('Revoke this person’s or link’s access to future imports? Existing copies will remain independent.'))return; try { await api(`/shares/groups/${id}/${targetId}`, { method: 'DELETE' }); if (targetId===shareId) { setShareId(''); setShareLink(''); } setShareNotice('Access revoked.'); await reloadShares(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to revoke access'); } }
  if (!group) return <AppShell title="Group"><p className="loading-note">{error || 'Opening your group…'}</p></AppShell>;
  return <AppShell title="Group"><div className="back-row"><Link href="/dashboard">← All groups</Link><Link href={`/dashboard/history?groupId=${id}`}>View history ↗</Link></div>
    <section className="detail-heading"><div><p className="eyebrow"><span className="eyebrow-dot"/> YOUR GROUP</p><form className="rename-form" onSubmit={saveTitle}><input aria-label="Group title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)}/><button aria-label="Save group name" title="Save name">↵</button></form><form className="description-form" onSubmit={saveDescription}><input aria-label="Group description" value={description} maxLength={1000} placeholder="Add a short description" onChange={(e)=>setDescription(e.target.value)}/><button className="text-button">Save description</button></form>{group.sourceGroup && <span className="imported-label">INDEPENDENT IMPORT</span>}</div><div className="detail-actions"><button className={`button button-light ${group.pinned ? 'pin-on' : ''}`} onClick={async () => { await api(`/groups/${id}/pin`, { method: 'PATCH', body: JSON.stringify({ pinned: !group.pinned }) }); reload(); }}>{group.pinned ? '⌖ Pinned' : '⌖ Pin group'}</button><button className="button button-light danger-text" onClick={deleteGroup}>Delete group</button></div></section>
    {error && <div className="notice error">{error}</div>}
    <div className="detail-columns"><section className="tasks-panel"><div className="section-heading"><h2>Tasks</h2><span>{group.tasks.filter((t) => t.completed).length}/{group.tasks.length} done</span></div>
      <form className="add-task-form" onSubmit={addTask}><input name="title" required maxLength={240} placeholder="What needs doing?"/><input name="description" maxLength={2000} placeholder="Add a note (optional)"/><button disabled={busy} className="button button-dark">{busy ? 'Adding…' : 'Add task'} <span>＋</span></button></form>
      {group.tasks.length ? <div className="task-items">{[...group.tasks].sort((a,b)=>a.position-b.position).map((task) => <TaskRow key={task._id} task={task} toggle={() => updateTask(task, { completed: !task.completed })} remove={() => removeTask(task)} edit={(value,description) => updateTask(task, { title: value, description })}/>)}</div> : <div className="empty-tasks"><span>✳</span><p>No tasks yet. Add the first one above.</p></div>}
    </section><aside className="share-panel"><p className="eyebrow">PASS IT ALONG</p><h2>Useful things<br/><em>are better shared.</em></h2><p>Share a snapshot with someone. Their import is their own copy, so your lists stay yours.</p>
      <form className="share-form" onSubmit={shareUser}><label>Share with a member<input name="identifier" required placeholder="Email or username"/></label><button className="button button-dark">Send invite <span>↗</span></button></form>
      <div className="share-divider"><span/> OR <span/></div><button className="button button-light share-link-button" onClick={makeLink}>Create a share link <span>↗</span></button>
      {shareNotice && <div className="notice success">{shareNotice}</div>}{shareLink && <div className="share-link-result"><small>PUBLIC SHARE LINK · ANYONE WITH IT CAN IMPORT</small><input aria-label="Public share link" readOnly value={shareLink}/><button className="button button-dark copy-share-button" onClick={copyShareLink}>Copy link <span>▣</span></button></div>}{activeShares.length>0&&<div className="active-shares"><small>ACTIVE ACCESS</small>{activeShares.map(s=><div key={s.id}><span>{s.type==='link'?'Share link':s.recipient?.username||s.recipient?.email}{s.expiresAt?` · expires ${new Date(s.expiresAt).toLocaleDateString()}`:''}</span><button className="text-button danger-text" onClick={()=>revokeShare(s.id)}>Revoke</button></div>)}</div>}
    </aside></div>
  </AppShell>;
}

function TaskRow({ task, toggle, remove, edit }: { task: TodoTask; toggle: () => void; remove: () => void; edit: (title: string, description: string) => void }) {
  const [editing, setEditing] = useState(false);
  function save(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const data=new FormData(e.currentTarget); const value = String(data.get('title') || '').trim(); const description=String(data.get('description')||'').trim(); if (value) edit(value,description); setEditing(false); }
  return <article className={`task-row ${task.completed ? 'task-completed' : ''}`}><button className="task-check" onClick={toggle} aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}>{task.completed ? '✓' : ''}</button><div className="task-content">{editing ? <form className="task-edit-form" onSubmit={save}><input autoFocus name="title" defaultValue={task.title} maxLength={240}/><input name="description" defaultValue={task.description} maxLength={2000} placeholder="Task description (optional)"/><button className="text-button">Save</button></form> : <><b>{task.title}</b>{task.description && <p>{task.description}</p>}<small>{task.completed && task.completedAt ? `Completed ${new Date(task.completedAt).toLocaleString()}` : `Added ${new Date(task.createdAt).toLocaleDateString()}`}</small></>}</div><div className="task-actions"><button title="Edit task" aria-label="Edit task" onClick={() => setEditing(!editing)}>✎</button><button title="Delete task" aria-label="Delete task" onClick={remove}>×</button></div></article>;
}
