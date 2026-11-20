import { Component, ErrorInfo, ReactNode } from 'react';
import { Button } from '../../components/ui/Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(_error: Error, _errorInfo: ErrorInfo) {
    // Errors can be logged to diagnostic services if configured in production
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: undefined });
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-surface">
          <div className="w-16 h-16 rounded-3xl bg-error-container/30 text-error flex items-center justify-center mb-4">
            <span className="material-symbols-outlined text-3xl">report_problem</span>
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight mb-2">
            Something Went Wrong
          </h1>
          <p className="text-sm text-on-surface-variant max-w-md mb-6 leading-relaxed">
            An unexpected error occurred in the application view. Please reload or return to the main dashboard.
          </p>
          <div className="flex items-center gap-3">
            <Button variant="primary" size="md" onClick={() => window.location.reload()}>
              Reload Page
            </Button>
            <Button variant="outline" size="md" onClick={this.handleReset}>
              Return Home
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
