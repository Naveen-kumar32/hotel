export default function Logo({ withTagline = true }) {
  return (
    <span className="logo">
      <svg className="logo__mark" viewBox="0 0 28 28" aria-hidden="true">
        <path d="M5 24 14 3l9 21" />
        <path d="M8.6 16h10.8" />
        <path d="M14 3v21" className="logo__axis" />
      </svg>
      <span className="logo__type">
        <span className="logo__name">Aurelis</span>
        {withTagline && <span className="logo__tag">Residences</span>}
      </span>
    </span>
  );
}
