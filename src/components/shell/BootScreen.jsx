import { Component } from 'react';
import './BootScreen.css';

export function BootScreen() {
  return (
    <div className="boot" role="status" aria-live="polite">
      <span className="boot__line" aria-hidden="true" />
      <span className="t-mono">Loading the building</span>
    </div>
  );
}

/** Error boundary with a retry; shows validation details for broken data. */
export class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    console.error(error);
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="boot boot--error" role="alert">
        <p className="t-mono">{this.props.title || 'Something went wrong'}</p>
        <p className="boot__msg">{error.message}</p>
        {error.details && (
          <ul className="boot__details">
            {error.details.slice(0, 12).map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className="boot__retry"
          onClick={() => {
            this.props.onRetry?.();
            this.setState({ error: null });
          }}
        >
          Try again
        </button>
      </div>
    );
  }
}
