import React from 'react';

interface Props {
  fallbackTitle?: string;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Gagal memuat tampilan.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full min-h-[260px] w-full flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-6 text-center">
          <p className="text-sm font-semibold text-slate-900">
            {this.props.fallbackTitle ?? 'Tampilan 3D sementara tidak tersedia'}
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-600">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-4 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
          >
            Muat Ulang Tampilan
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
