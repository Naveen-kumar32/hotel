/**
 * Editorial section header: index + label, then a heading revealed line by line.
 * `lines` is an array of strings / nodes, one per visual line.
 */
export default function SectionHeading({ index, label, lines, as: Tag = 'h2', className = '', id, children }) {
  return (
    <header className={`section-heading ${className}`}>
      <p className="label section-heading__label" data-reveal="up">
        <span className="section-heading__index">{index}</span>
        <span className="section-heading__bar" aria-hidden="true" />
        {label}
      </p>
      <Tag className="display section-heading__title" data-reveal="lines" id={id}>
        {lines.map((line, i) => (
          <span className="line-mask" key={i}>
            <span>{line}</span>
          </span>
        ))}
      </Tag>
      {children}
    </header>
  );
}
