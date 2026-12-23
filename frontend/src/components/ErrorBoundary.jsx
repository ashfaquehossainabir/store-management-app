import { Component } from 'react';
import { TriangleAlert } from 'lucide-react';
import { EmptyState } from './ui';

/** Keeps a crash on one screen from blanking the whole app. Give it a key that changes with the screen, so moving on clears it. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="page">
        <EmptyState
          icon={TriangleAlert}
          title="This screen couldn't be shown"
          action={<button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>}
        >
          Reload the page. If it keeps happening, check that the server is running the same version as the app.
        </EmptyState>
      </main>
    );
  }
}
