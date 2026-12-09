export default function Wordmark({ name, sub }) {
  return (
    <span className="wordmark">
      <svg className="wordmark__mark" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 21V9a7 7 0 0 1 14 0v12M5 21h14M12 2v19" />
      </svg>
      <span className="wordmark__name t-display">{name}</span>
      {sub && <span className="wordmark__sub t-mono">{sub}</span>}
    </span>
  );
}
