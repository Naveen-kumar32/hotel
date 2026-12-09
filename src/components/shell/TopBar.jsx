import { ArrowLeft } from 'lucide-react';
import { href, goUp, setQuery } from '../../lib/router';
import { useProject } from '../../state/ProjectContext';
import { findFloor, findUnit } from '../../lib/project';
import Wordmark from '../ui/Wordmark';
import { setActiveProject } from '../../lib/localStore';
import './TopBar.css';

function crumbs(p, route) {
  const list = [{ label: 'Building', route: { name: 'building', params: {} } }];
  const floor = route.params.floor && findFloor(p, route.params.floor);
  if (floor) list.push({ label: floor.label, route: { name: 'floor', params: { floor: floor.slug } } });
  const unit = floor && route.params.unit && findUnit(p, floor, route.params.unit);
  if (unit) list.push({ label: `Room ${unit.code}`, route: { name: 'unit', params: route.params } });
  if (route.name === 'view') list.push({ label: 'Window view', route });
  if (route.name === 'tour') list.push({ label: 'Home tour', route });
  return list;
}

export default function TopBar({ route }) {
  const p = useProject();
  const trail = crumbs(p, route);
  const dark = route.name === 'view' || route.name === 'tour';

  return (
    <header className={`topbar ${dark ? 'topbar--dark' : ''}`}>
      <a className="topbar__brand" href={href({ name: 'building', params: {} })} aria-label={`${p.meta.fullName}: building overview`}>
        <Wordmark name={p.meta.name} sub={p.meta.subtitle} />
      </a>

      <nav className="topbar__trail" aria-label="You are here">
        {route.name !== 'building' && (
          <button type="button" className="topbar__up" onClick={() => goUp(route)} aria-label="Back to the previous level">
            <ArrowLeft size={16} strokeWidth={1.5} />
          </button>
        )}
        <ol>
          {trail.map((c, i) => (
            <li key={c.label}>
              {i < trail.length - 1 ? (
                <a href={href(c.route)}>{c.label}</a>
              ) : (
                <span aria-current="page">{c.label}</span>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <div className="topbar__end">
        {p.previewOf && (
          <span className="topbar__preview t-mono">
            Preview draft ·{' '}
            <a href={`#/admin/builder?id=${p.previewOf.id}`}>edit</a> ·{' '}
            <button type="button" onClick={() => { setActiveProject(null); window.location.hash = '#/'; window.location.reload(); }}>exit</button>
          </span>
        )}
        <button type="button" className="topbar__cta" onClick={() => setQuery({ enquire: '1' })}>
          Enquire
        </button>
      </div>
    </header>
  );
}
