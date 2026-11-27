import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center app-monochrome p-6">
          <div className="max-w-md w-full glass-card p-6 space-y-4">
            <h1 className="text-xl font-bold tracking-tight text-white">
              Something went wrong
            </h1>
            <p className="text-sm text-[#A0A0A8] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 btn-primary-pill text-sm font-semibold"
            >
              Reload Track MaXXXer
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
