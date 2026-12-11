import { Component } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from './Button';

/**
 * Catches render errors below it. Pass `resetKey` (e.g. the pathname)
 * so navigating away clears the error. Optional custom `fallback(error, reset)`.
 */
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.reset();
  }

  reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(error, this.reset);

    return (
      <div role="alert" className="mx-auto flex max-w-md flex-col items-center px-6 py-20 text-center">
        <p className="text-sm font-medium text-ink">This view stopped working</p>
        <p className="mt-1 text-[13px] text-ink-3">
          Something in the page failed to render. Your data is safe. Try again, and if it keeps happening, reload the
          app.
        </p>
        <p className="mt-3 max-w-full truncate rounded-tag bg-raised px-2 py-1 font-mono text-xs text-ink-2">
          {error.message}
        </p>
        <div className="mt-5 flex gap-2">
          <Button icon={RotateCcw} onClick={this.reset}>
            Try again
          </Button>
          <Button variant="ghost" onClick={() => window.location.reload()}>
            Reload app
          </Button>
        </div>
      </div>
    );
  }
}
