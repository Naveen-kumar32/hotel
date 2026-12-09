import { useEffect, useState } from 'react';
import { LogOut, Plus, Eye, Pencil, Trash2, Lock } from 'lucide-react';
import { adminConfig } from '../config/app';
import { listDrafts, saveDraft, deleteDraft, setActiveProject, uid } from '../lib/localStore';
import { newDraft } from '../lib/compile';
import { navigate } from '../lib/router';
import Wordmark from '../components/ui/Wordmark';
import Builder from './Builder';
import './admin.css';

const SESSION = 'elysian.admin';
const signedIn = () => sessionStorage.getItem(SESSION) === '1';

export default function AdminApp({ route }) {
  const [authed, setAuthed] = useState(signedIn);
  const page = route.params.page;

  useEffect(() => {
    if (authed && page === 'login') navigate({ name: 'admin', params: { page: 'projects' } }, { replace: true });
    if (!authed && page !== 'login') navigate({ name: 'admin', params: { page: 'login' } }, { replace: true });
  }, [authed, page]);

  const logout = () => {
    sessionStorage.removeItem(SESSION);
    setAuthed(false);
  };

  if (!authed) return <Login onSuccess={() => setAuthed(true)} />;

  return (
    <div className="admin">
      <header className="admin__bar">
        <a href="#/admin/projects" className="admin__brand"><Wordmark name="Elysian" sub="Builder" /></a>
        <a href="#/" className="t-mono admin__link" onClick={() => setActiveProject(null)}>Open sample site</a>
        <button type="button" className="admin__logout t-mono" onClick={logout}><LogOut size={14} /> Sign out</button>
      </header>
      <main className="admin__main" id="main" tabIndex={-1}>
        {page === 'builder' && route.query.id ? <Builder id={route.query.id} /> : <Projects />}
      </main>
    </div>
  );
}

function Login({ onSuccess }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  return (
    <div className="login">
      <form
        className="login__card"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim() === adminConfig.demoPasscode) {
            sessionStorage.setItem(SESSION, '1');
            onSuccess();
          } else setErr('That passcode is not correct.');
        }}
      >
        <Wordmark name="Elysian" sub="Builder" />
        <h1 className="t-display">Sign in</h1>
        <p>Build a property experience from your own images: a building elevation, floor plans, interiors, 360° panoramas and window views.</p>
        <label>
          Passcode
          <input type="password" value={code} autoComplete="current-password" onChange={(e) => { setCode(e.target.value); setErr(''); }} aria-invalid={!!err} aria-describedby="login-err" autoFocus />
        </label>
        <span id="login-err" className="login__err" role="alert">{err}</span>
        <button type="submit" className="btn btn--ink"><Lock size={15} /> Sign in</button>
        <p className="login__demo">Demo access — passcode <code>{adminConfig.demoPasscode}</code>. This check runs in your browser only; a production build needs server-side authentication.</p>
        <a href="#/" className="t-mono login__back">← Back to the experience</a>
      </form>
    </div>
  );
}

function Projects() {
  const [drafts, setDrafts] = useState(null);
  const reload = () => listDrafts().then(setDrafts);
  useEffect(() => {
    reload();
  }, []);

  const create = async () => {
    const d = newDraft(uid('p'));
    await saveDraft(d);
    navigate({ name: 'admin', params: { page: 'builder' }, query: { id: d.id } });
  };
  const preview = (id) => {
    setActiveProject(id);
    window.location.hash = '#/';
    window.location.reload();
  };

  return (
    <div className="projects">
      <header className="projects__head">
        <div>
          <h1 className="t-display">Projects</h1>
          <p>Each project becomes a complete experience: building → floors → rooms → tours and window views. Drafts are stored in this browser.</p>
        </div>
        <button type="button" className="btn btn--ink" onClick={create}><Plus size={16} /> New project</button>
      </header>
      <ul className="projects__list">
        <li className="projects__item">
          <div>
            <p className="t-display projects__name">Elysian Hotel &amp; Resort</p>
            <p className="t-mono t-muted">Sample project · public/data/projects/elysian/project.json</p>
          </div>
          <div className="projects__actions">
            <button type="button" className="btn btn--line" onClick={() => preview(null)}><Eye size={15} /> Open</button>
          </div>
        </li>
        {drafts === null && <li className="t-mono t-muted">Loading…</li>}
        {drafts?.map((d) => (
          <li key={d.id} className="projects__item">
            <div>
              <p className="t-display projects__name">{d.name || 'Untitled project'}</p>
              <p className="t-mono t-muted">Draft · edited {new Date(d.updatedAt).toLocaleString()} · {d.plates.length} plan(s), {d.views.length} view(s)</p>
            </div>
            <div className="projects__actions">
              <a className="btn btn--line" href={`#/admin/builder?id=${d.id}`}><Pencil size={15} /> Edit</a>
              <button type="button" className="btn btn--line" onClick={() => preview(d.id)}><Eye size={15} /> Preview</button>
              <button type="button" className="btn btn--line" aria-label={`Delete ${d.name}`} onClick={async () => { if (confirm(`Delete “${d.name}” and its images from this browser?`)) { await deleteDraft(d); reload(); } }}><Trash2 size={15} /></button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
