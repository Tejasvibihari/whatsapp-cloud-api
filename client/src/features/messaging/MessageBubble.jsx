import { FileText } from 'lucide-react';
import { DeliveryTicks } from '@/components/common/DeliveryTicks';
import { cn } from '@/utils/cn';
import { formatTime } from '@/utils/format';

/** One message. Outbound bubbles sit right on the accent tint and carry delivery ticks. */
export function MessageBubble({ message }) {
  const out = message.direction === 'out';
  const failed = message.status === 'failed';

  return (
    <li className={cn('flex flex-col', out ? 'items-end' : 'items-start')}>
      <div
        className={cn(
          'max-w-[85%] rounded-card px-3 pt-2 pb-1.5 text-sm leading-5 shadow-hairline sm:max-w-[70%]',
          out ? 'rounded-tr-tag bg-accent-soft text-ink' : 'rounded-tl-tag bg-surface text-ink',
          failed && 'ring-1 ring-danger/40',
        )}
      >
        {message.type === 'template' && (
          <p className="mb-1 flex items-center gap-1.5 font-mono text-[11px] text-accent-ink">
            <FileText aria-hidden="true" className="size-3" strokeWidth={1.75} />
            {message.templateName}
          </p>
        )}
        {message.type === 'button_reply' && <p className="mb-0.5 text-[11px] text-ink-3">Tapped a quick reply</p>}
        <p className="whitespace-pre-line">{message.body}</p>
        <p className="mt-1 flex items-center justify-end gap-1 font-mono text-[11px] text-ink-3 tabular">
          <time dateTime={message.at}>{formatTime(message.at)}</time>
          {out && <DeliveryTicks status={message.status} />}
        </p>
      </div>
      {failed && message.error && <p className="mt-1 text-xs text-danger-ink">{message.error}</p>}
    </li>
  );
}
