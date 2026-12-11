import { memo, useContext } from 'react';
import { Handle, Position } from '@xyflow/react';
import { AlertTriangle, CircleAlert } from 'lucide-react';
import { cn } from '@/utils/cn';
import { NODE_TYPES, TONES } from './nodeCatalog';
import { FlowEditorContext } from './flowEditorContext';


const handleClass = '!size-3 !border-2';

function Outputs({ outputs, connectable }) {
  if (outputs.length === 0) return null;
  if (outputs.length === 1 && !outputs[0].label) {
    return <Handle type="source" position={Position.Right} id={outputs[0].id} isConnectable={connectable} className={handleClass} style={{ top: 26 }} />;
  }
  return (
    <ul className="border-t border-line py-1">
      {outputs.map((o) => (
        <li key={o.id} className="relative flex h-7 items-center justify-end pr-4 pl-3 text-xs text-ink-2">
          <span className="truncate">{o.label}</span>
          <Handle type="source" position={Position.Right} id={o.id} isConnectable={connectable} className={handleClass} />
        </li>
      ))}
    </ul>
  );
}

function FlowNodeView({ id, type, data, selected }) {
  const { issues } = useContext(FlowEditorContext);
  const meta = NODE_TYPES[type];
  if (!meta) return null;
  const tone = TONES[meta.category];
  const Icon = meta.icon;
  const outputs = meta.outputs(data);
  const summary = meta.summary(data);
  const mine = issues[id] || [];
  const errors = mine.filter((i) => i.level === 'error');

  return (
    <div
      className={cn(
        'w-64 rounded-card border bg-surface shadow-hairline transition-[border-color,box-shadow] duration-150',
        selected ? 'border-accent shadow-[0_0_0_3px_var(--color-accent-soft)]' : errors.length ? 'border-danger/60' : 'border-line-strong hover:border-ink-3',
      )}
    >
      {type !== 'start' && <Handle type="target" position={Position.Left} className={handleClass} style={{ top: 26 }} />}

      <div className="flex items-start gap-2.5 px-3 pt-3 pb-2">
        <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-control', tone.chip)}>
          <Icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] leading-5 font-medium text-ink">{data.label || meta.label}</p>
          {data.label && <p className="truncate text-[11px] leading-4 text-ink-3">{meta.label}</p>}
        </div>
        {errors.length > 0 ? (
          <span title={errors.map((e) => e.message).join('\n')} className="flex items-center gap-1 rounded-tag bg-danger-soft px-1.5 text-[11px] leading-5 font-medium text-danger-ink">
            <CircleAlert aria-hidden="true" className="size-3" />
            {errors.length}
          </span>
        ) : (
          mine.length > 0 && (
            <span title={mine.map((e) => e.message).join('\n')} className="text-warning">
              <AlertTriangle aria-label="Has warnings" className="size-3.5" />
            </span>
          )
        )}
      </div>

      {summary && <p className="line-clamp-3 px-3 pb-3 text-xs leading-[18px] whitespace-pre-line text-ink-2">{summary}</p>}
      {!summary && <p className="px-3 pb-3 text-xs text-ink-3 italic">Not set up yet</p>}

      <Outputs outputs={outputs} connectable />
    </div>
  );
}

export const FlowNode = memo(FlowNodeView);
