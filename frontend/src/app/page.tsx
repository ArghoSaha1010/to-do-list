import Link from 'next/link';

const previewTasks = [
  ['Finalize the project outline', true],
  ['Review notes from Monday', false],
  ['Share the reading list', false],
] as const;

export default function HomePage() {
  return <main className="landing">
    <nav className="topbar shell">
      <Link className="brand" href="/" aria-label="Work Log home"><span className="brand-mark">N</span> Work Log</Link>
      <div className="nav-actions"><Link href="/login" className="text-link">Log in</Link><Link href="/register" className="button button-dark button-small">Get started <span>↗</span></Link></div>
    </nav>
    <section className="hero shell">
      <div className="hero-copy">
        <p className="eyebrow"><span className="eyebrow-dot"/> A little more room to think</p>
        <h1>Make space for<br/><em>what matters.</em></h1>
        <p className="hero-intro">A calm home for your to-dos, ideas, and the people you work alongside. Keep things moving without the noise.</p>
        <div className="hero-actions"><Link href="/register" className="button button-dark">Create your account <span>↗</span></Link><Link href="/login" className="button button-light">I already have an account</Link></div>
        <div className="hero-note"><span className="avatar-stack"><i>M</i><i>J</i><i>A</i></span><span>A little more organized, together.</span></div>
      </div>
      <div className="hero-art" aria-label="Preview of a personal task list">
        <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/>
        <div className="task-card">
          <div className="card-top"><div><span className="card-kicker">YOUR SPACE</span><h2>Monday, gently.</h2></div><span className="card-menu">···</span></div>
          <div className="card-date">A good place to begin <span>↗</span></div>
          <div className="task-list">{previewTasks.map(([task, done], i) => <div className={`preview-task ${done ? 'is-done' : ''}`} key={task}><span className="check-circle">{done ? '✓' : ''}</span><span>{task}</span><small>0{i + 1}</small></div>)}</div>
          <div className="card-footer"><span><b/> 2 things in progress</span><span>•••</span></div>
        </div>
        <div className="floating-note"><span>✳</span><div><small>GOOD THINGS</small><b>One thing at a time.</b></div></div>
        <span className="art-spark spark-a">✳</span><span className="art-spark spark-b">✳</span>
      </div>
    </section>
    <section className="bottom-strip"><div className="shell strip-inner"><span>LESS SCATTERED, MORE PRESENT</span><span className="strip-line"/><span>YOUR TASKS. YOUR PEOPLE. YOUR PACE.</span></div></section>
  </main>;
}
