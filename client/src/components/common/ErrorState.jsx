import { RotateCcw } from 'lucide-react';
import { Alert, Button } from '@/components/ui';

/** Standard "couldn't load" banner with retry, used by every page. */
export function ErrorState({ error, onRetry, what = 'this data', className }) {
  return (
    <Alert
      variant="error"
      title={`Couldn’t load ${what}`}
      className={className}
      action={
        onRetry && (
          <Button size="sm" icon={RotateCcw} onClick={onRetry}>
            Retry
          </Button>
        )
      }
    >
      {error?.message ?? 'The request failed. Check your connection and try again.'}
    </Alert>
  );
}
