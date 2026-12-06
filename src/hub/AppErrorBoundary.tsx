import { Component, type ReactNode } from 'react';
import { Button, Card } from '../core/ui';

interface Props {
  appName: string;
  onExit: () => void;
  /** Called once per crash (e.g. to drop a failed lazy chunk so a retry re-fetches it). */
  onError?: () => void;
  children: ReactNode;
}
interface State {
  error: Error | null;
}

/** Isolates one app: if it throws, show a friendly screen; the hub keeps working. */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(`[hub] ${this.props.appName} crashed`, error);
    this.props.onError?.();
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="hub-crash">
        <Card>
          <h2>{this.props.appName} ran into a problem</h2>
          <p className="muted">Your saved data was not changed. The rest of your apps keep working.</p>
          <details>
            <summary className="muted">Details</summary>
            <pre>{error.message}</pre>
          </details>
          <div className="hub-crash__actions">
            <Button variant="dark" block onClick={this.props.onExit}>
              Back to hub
            </Button>
            <Button variant="secondary" block onClick={() => this.setState({ error: null })}>
              Try again
            </Button>
          </div>
        </Card>
      </div>
    );
  }
}
