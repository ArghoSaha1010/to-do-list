'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

export default function ImportPage(){
  const router=useRouter(); const [token,setToken]=useState(''); const [state,setState]=useState<'checking'|'ready'|'done'|'error'>('checking'); const [error,setError]=useState('');
  useEffect(()=>{const incomingToken=new URLSearchParams(window.location.search).get('token')||'';setToken(incomingToken);api('/auth/me').then(()=>setState('ready')).catch(()=>setState('error'));},[]);
  async function importGroup(){try{const result=await api<{group:{_id:string}}>('/shares/import-link',{method:'POST',body:JSON.stringify({token})});setState('done');router.replace(`/dashboard/groups/${result.group._id}`);}catch(e){setError(e instanceof Error?e.message:'Unable to import the shared group');setState('error');}}
  const returnUrl = `/import?token=${encodeURIComponent(token)}`;
  return <main className="auth-page"><Link className="brand auth-brand" href="/"><span className="brand-mark">N</span> Work Log</Link><section className="auth-card"><p className="eyebrow"><span className="eyebrow-dot"/> A group was shared with you</p><h1>Make it<br/><em>your own.</em></h1><p className="auth-intro">Importing creates a separate copy in your account. Your changes stay private to you.</p>{!token&&<div className="notice error">This share link is missing its access token.</div>}{state==='checking'&&<p className="subtle">Checking your sign-in…</p>}{state==='ready'&&<button className="button button-dark auth-submit" disabled={!token} onClick={importGroup}>Import my copy <span>↗</span></button>}{state==='error'&&<><div className={`notice ${error?'error':''}`}>{error||'Please sign in before importing this group.'}</div><Link className="button button-dark auth-submit" href={`/login?next=${encodeURIComponent(returnUrl)}`}>Log in to continue <span>↗</span></Link><p className="auth-switch">Need an account? <Link href={`/register?next=${encodeURIComponent(returnUrl)}`}>Create one</Link></p></>}{state==='done'&&<div className="notice success">Your independent copy is ready.</div>}</section></main>;
}
