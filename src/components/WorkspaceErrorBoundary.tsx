import React from 'react';
import { AlertTriangle, RefreshCw, Shield } from 'lucide-react';

interface WorkspaceErrorBoundaryProps {
  activeContextLabel: string;
  onResetSafeMode?: () => void;
  children: React.ReactNode;
}

interface WorkspaceErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class WorkspaceErrorBoundary extends React.Component<
  WorkspaceErrorBoundaryProps,
  WorkspaceErrorBoundaryState
> {
  constructor(props: WorkspaceErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): WorkspaceErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected module runtime error.',
    };
  }

  componentDidUpdate(prevProps: WorkspaceErrorBoundaryProps) {
    if (prevProps.activeContextLabel !== this.props.activeContextLabel && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-[#10151F] border border-amber-500/40 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#E6EDF7]">
                Isolated Module Recovery — {this.props.activeContextLabel}
              </h3>
              <p className="text-xs text-slate-400">
                A runtime error occurred inside this panel. The rest of the studio and your host state remain completely unaffected.
              </p>
              <div className="mt-2 bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 font-mono text-xs text-amber-300 break-all">
                {this.state.errorMessage}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={this.handleRecover}
              className="px-3.5 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Panel</span>
            </button>
            {this.props.onResetSafeMode && (
              <button
                onClick={() => {
                  this.props.onResetSafeMode?.();
                  this.handleRecover();
                }}
                className="px-3.5 py-2 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-emerald-300 hover:border-emerald-500/40 flex items-center gap-1.5"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Switch to Low-RAM Safe Profile</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
