import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto max-w-xl px-4 py-20 text-center">
          <h2 className="text-2xl">Something went wrong</h2>
          <p className="mt-2 text-sm text-slate-400">
            {String(this.state.error.message || this.state.error)}
          </p>
          <button className="btn-gold mt-6" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
