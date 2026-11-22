import { Component, ErrorInfo, ReactNode } from 'react';
import { Button } from './ui/Button';

interface Props {
  children: ReactNode;
  locationKey?: string;
}

interface State {
  hasError: boolean;
}

export class RouteErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, _errorInfo: ErrorInfo) {
    // Strictly log only the error name and the current route (no raw error text, stack traces, or personal data)
    const currentRoute = typeof window !== 'undefined' ? window.location.pathname : 'unknown';
    console.error(`Route error [${error.name}] at ${currentRoute}`);
  }

  public componentDidUpdate(prevProps: Props) {
    // Automatically clear error when navigating away to another route
    if (prevProps.locationKey !== this.props.locationKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          aria-live="assertive"
          className="flex flex-col items-center justify-center p-8 sm:p-12 text-center bg-white border border-teal-100 rounded-2xl shadow-clinical-card my-6 max-w-2xl mx-auto"
        >
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mb-4">
            <span className="material-symbols-outlined text-2xl">warning</span>
          </div>
          <h2 className="font-headline text-lg sm:text-xl font-bold text-[#0F292B] tracking-tight mb-2">
            Unable to load page content
          </h2>
          <p className="text-xs sm:text-sm text-[#4A6062] max-w-md mb-6 leading-relaxed">
            An unexpected error occurred while rendering this section. The rest of your portal remains operational.
          </p>
          <div className="flex items-center gap-3">
            <Button variant="primary" size="sm" onClick={this.handleRetry}>
              <span className="material-symbols-outlined text-sm">refresh</span>
              Retry
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
