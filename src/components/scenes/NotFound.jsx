import { href } from '../../lib/router';

export default function NotFound({ what = 'page' }) {
  return (
    <section className="boot" role="alert">
      <p className="t-mono">Not found</p>
      <p className="boot__msg">That {what} isn’t part of this building.</p>
      <a className="btn btn--line" href={href({ name: 'building', params: {} })} data-scene-title tabIndex={-1}>
        Back to the building
      </a>
    </section>
  );
}
