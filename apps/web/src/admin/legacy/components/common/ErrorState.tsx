// @ts-nocheck
import { AlertTriangle } from '../../icons';
import { Button } from '../ui/Button';

export function ErrorState({ message, onRetry }) {
  return (
    <div className="error-state">
      <AlertTriangle size={24} />
      <div><strong>Could not load this section.</strong><p>{message}</p></div>
      {onRetry ? <Button variant="secondary" onClick={onRetry}>Try again</Button> : null}
    </div>
  );
}
