'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';

type Entry = { _id: string; action: string; itemName: string; details: string; createdAt: string };
const labels: Record<string,string> = { group_created:'Group created',group_renamed:'Group renamed',group_deleted:'Group deleted',group_imported:'Group imported',task_created:'Task added',task_edited:'Task edited',task_completed:'Task completed',task_uncompleted:'Task reopened',task_deleted:'Task deleted' };
export default function HistoryPage() {
  const [rows,setRows] = useState<Entry[]>([]); const [error,setError] = useState('');
  useEffect(() => { const groupId = new URLSearchParams(window.location.search).get('groupId'); api<{history:Entry[]}>(`/groups/history${groupId ? `?groupId=${encodeURIComponent(groupId)}` : ''}`).then(v=>setRows(v.history)).catch(e=>setError(e.message)); },[]);
  return <AppShell title="Activity"><div className="simple-heading"><p className="eyebrow"><span className="eyebrow-dot"/> A trail of little steps</p><h1>Activity<br/><em>history.</em></h1><p className="subtle">Changes made to your groups and tasks.</p></div>{error && <div className="notice error">{error}</div>}
    <section className="history-list">{rows.length ? rows.map((row)=><article className="history-row" key={row._id}><span className="history-dot">✳</span><div><b>{labels[row.action] || row.action}: {row.itemName}</b>{row.details && <p>{row.details}</p>}<small>{new Date(row.createdAt).toLocaleString()}</small></div></article>) : <div className="empty-state compact"><span>◷</span><h2>No activity yet</h2><p>When you add or update a task, it will appear here.</p></div>}</section>
  </AppShell>;
}
