import { ArrowUpRight, ArrowDown } from 'lucide-react';
import './Button.css';

const ICONS = { arrow: ArrowUpRight, down: ArrowDown };

/**
 * Elegant CTA. `variant`: "solid" | "outline" | "text".
 * Label must be a string (it is duplicated for the hover roll animation).
 */
export default function Button({ href, children, variant = 'outline', icon = 'arrow', className = '', ...rest }) {
  const Tag = href ? 'a' : 'button';
  const Icon = icon ? ICONS[icon] : null;

  return (
    <Tag href={href} type={href ? undefined : rest.type || 'button'} className={`btn btn--${variant} ${className}`} {...rest}>
      <span className="btn__label">
        <span className="btn__text" data-text={children}>
          {children}
        </span>
      </span>
      {Icon && (
        <span className="btn__icon" aria-hidden="true">
          <Icon size={15} strokeWidth={1.25} />
        </span>
      )}
    </Tag>
  );
}
