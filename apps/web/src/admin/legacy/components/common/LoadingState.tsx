// @ts-nocheck
export function LoadingState({ label = 'Loading data…' }) {
  return <div className="loading-state"><span className="spinner" />{label}</div>;
}
