import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Background, BackgroundVariant, Controls, MarkerType, MiniMap, ReactFlow, ReactFlowProvider, useReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  ArrowLeft,
  CircleAlert,
  History,
  MousePointerClick,
  Pause,
  Play,
  Plus,
  Save,
  Settings2,
  TriangleAlert,
} from 'lucide-react';
import { Badge, Button, ConfirmDialog, Popover, SkeletonText, Tooltip, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FLOW_STATUS } from '@/constants/status';
import { ROUTES } from '@/constants/routes';
import { useAccess } from '@/hooks/useAccess';
import { useAsync } from '@/hooks/useAsync';
import { companyService } from '@/services/companyService';
import { flowService } from '@/services/flowService';
import { cn } from '@/utils/cn';
import { formatRelative } from '@/utils/format';
import { FlowNode } from '@/features/flows/FlowNode';
import { FlowEditorContext } from '@/features/flows/flowEditorContext';
import { DRAG_TYPE, NodeTypeList } from '@/features/flows/NodePalette';
import { NodeInspector } from '@/features/flows/NodeInspector';
import { FlowSettingsModal } from '@/features/flows/FlowSettingsModal';
import { RunsModal } from '@/features/flows/RunsModal';
import { LANGUAGE_NAMES, NODE_TYPES, TONES } from '@/features/flows/nodeCatalog';
import { useFlowEditor } from '@/features/flows/useFlowEditor';

const EDGE_DEFAULTS = { markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: '#a3a3a3' }, interactionWidth: 18 };
// Every step type renders with the same card.
const nodeTypes = Object.fromEntries(Object.keys(NODE_TYPES).map((t) => [t, FlowNode]));
const MINIMAP_COLORS = { trigger: '#1d7a55', send: '#2f5d88', company: '#6a4c9c', logic: '#a35b06', finish: '#6e6e6e' };

export default function FlowBuilderPage() {
  return (
    <ReactFlowProvider>
      <FlowBuilder />
    </ReactFlowProvider>
  );
}

function FlowBuilder() {
  const { flowId } = useParams();
  const toast = useToast();
  const { can } = useAccess();
  const canEdit = can('flows.edit');
  const flow = useAsync(() => flowService.get(flowId), [flowId]);
  const company = useAsync(() => companyService.status().catch(() => null), []);
  const editor = useFlowEditor(flow.data);
  const rf = useReactFlow();
  const canvasRef = useRef(null);

  const [saving, setSaving] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [runsOpen, setRunsOpen] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [quickAdd, setQuickAdd] = useState(null); // { x, y, flowPos, from }
  const [serverErrors, setServerErrors] = useState([]);

  const { issues } = editor;
  const issueMap = useMemo(() => {
    const map = { ...issues.byNode };
    for (const e of serverErrors) if (e.nodeId) (map[e.nodeId] ||= []).push({ ...e, level: 'error' });
    return map;
  }, [issues, serverErrors]);

  /* ---------------------------------------------------------------- save */

  const save = useCallback(async () => {
    if (!editor.meta.name.trim()) return toast.warning('Name the flow before saving');
    setSaving(true);
    try {
      const saved = await flowService.save(flowId, editor.payload());
      editor.markSaved(saved);
      // Keep the page's copy in step with what the server stored.
      flow.setData(saved);
      setServerErrors([]);
      toast.success('Flow saved', { description: issues.errors.length ? `${issues.errors.length} problem${issues.errors.length > 1 ? 's' : ''} to fix before it can go live` : undefined });
      return true;
    } catch (err) {
      setServerErrors(err.errors?.filter((e) => typeof e === 'object') ?? []);
      toast.error('Flow not saved', { description: err.message });
      return false;
    } finally {
      setSaving(false);
    }
  }, [editor, flowId, flow, issues.errors.length, toast]);

  const changeStatus = async (status) => {
    if (status === 'active' && issues.errors.length) {
      focusNode(issues.errors.find((e) => e.nodeId)?.nodeId);
      return toast.error('Fix the flow first', { description: `${issues.errors.length} problem${issues.errors.length > 1 ? 's' : ''} must be fixed before it can go live.` });
    }
    setStatusBusy(true);
    try {
      if (editor.dirty && !(await save())) return;
      const res = await flowService.setStatus(flowId, status);
      flow.setData((f) => ({ ...f, ...res }));
      toast.success(status === 'active' ? 'Flow is live' : 'Flow paused', {
        description: status === 'active' ? 'Customers who send its keywords now get these replies.' : 'Customers in the middle of it were released.',
      });
    } catch (err) {
      setServerErrors(err.errors?.filter((e) => typeof e === 'object') ?? []);
      toast.error(status === 'active' ? 'Flow not turned on' : 'Status not changed', { description: err.message });
    } finally {
      setStatusBusy(false);
    }
  };

  // Ctrl/Cmd+S saves; warn before leaving with unsaved changes.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (editor.dirty && !saving && canEdit) save();
      }
    };
    const onLeave = (e) => {
      if (editor.dirty) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, [editor.dirty, save, saving, canEdit]);

  /* --------------------------------------------------------------- canvas */

  const focusNode = (id) => {
    const n = editor.nodes.find((x) => x.id === id);
    if (!n) return;
    editor.select(id);
    rf.setCenter(n.position.x + 128, n.position.y + 60, { zoom: Math.max(rf.getZoom(), 0.9), duration: 400 });
  };

  const addAtCenter = (type) => {
    const box = canvasRef.current?.getBoundingClientRect();
    const pos = box ? rf.screenToFlowPosition({ x: box.left + box.width / 2 - 128, y: box.top + box.height / 2 - 60 }) : { x: 0, y: 0 };
    // Nudge so repeated clicks don't stack exactly.
    const offset = (editor.nodes.length % 5) * 24;
    editor.addNode(type, { x: pos.x + offset, y: pos.y + offset });
  };

  const onDrop = (e) => {
    const type = e.dataTransfer.getData(DRAG_TYPE);
    if (!type || !NODE_TYPES[type]) return;
    e.preventDefault();
    editor.addNode(type, rf.screenToFlowPosition({ x: e.clientX - 20, y: e.clientY - 26 }));
  };

  const onConnectEnd = (event, state) => {
    if (!canEdit || state.isValid || !state.fromNode || state.fromHandle?.type !== 'source') return;
    const point = 'changedTouches' in event ? event.changedTouches[0] : event;
    const box = canvasRef.current.getBoundingClientRect();
    setQuickAdd({
      x: Math.min(point.clientX - box.left, box.width - 300),
      y: Math.min(point.clientY - box.top, box.height - 380),
      flowPos: rf.screenToFlowPosition({ x: point.clientX, y: point.clientY - 26 }),
      from: { nodeId: state.fromNode.id, handleId: state.fromHandle.id },
    });
  };

  const isValidConnection = (c) => c.source !== c.target && editor.nodes.find((n) => n.id === c.target)?.type !== 'start';

  /* ---------------------------------------------------------------- render */

  const back = (
    <Button as={Link} to={ROUTES.FLOWS} variant="ghost" size="sm" iconOnly icon={ArrowLeft} aria-label="All flows" />
  );

  if (flow.error) {
    return (
      <>
        <Button as={Link} to={ROUTES.FLOWS} variant="ghost" size="sm" icon={ArrowLeft} className="-ml-2 mb-3">
          All flows
        </Button>
        <ErrorState error={flow.error} onRetry={flow.reload} what="this flow" />
      </>
    );
  }
  if (!flow.data) return <SkeletonText lines={6} label="Loading flow" className="max-w-xl" />;

  const status = flow.data.status;
  const errorCount = issues.errors.length;
  const warningCount = issues.warnings.length;
  const selected = editor.selected;

  return (
    <FlowEditorContext.Provider value={{ issues: issueMap }}>
      <div className="-mx-4 -my-6 flex h-[calc(100dvh-3.5rem)] flex-col sm:-mx-6 lg:-mx-8">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-3 py-2 sm:px-4">
          {back}
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <input
                aria-label="Flow name"
                value={editor.meta.name}
                disabled={!canEdit}
                onChange={(e) => editor.setMeta({ name: e.target.value })}
                className="min-w-0 flex-1 truncate rounded-tag bg-transparent px-1 py-0.5 text-[15px] font-medium text-ink outline-none hover:bg-raised focus:bg-raised sm:max-w-sm"
              />
              <StatusBadge map={FLOW_STATUS} status={status} />
            </div>
            <p className="truncate px-1 text-xs text-ink-3">
              {editor.dirty ? <span className="text-warning-ink">Unsaved changes</span> : <>Saved {formatRelative(flow.data.updatedAt)}{flow.data.updatedBy && ` by ${flow.data.updatedBy}`}</>}
              <span aria-hidden="true"> · </span>
              {editor.meta.languages.map((l) => LANGUAGE_NAMES[l] || l).join(', ')}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <IssuesButton issues={issues} onFocus={focusNode} />
            <Tooltip content="Recent runs">
              <Button variant="ghost" size="sm" iconOnly icon={History} aria-label="Recent runs" onClick={() => setRunsOpen(true)} />
            </Tooltip>
            <Tooltip content="Flow settings">
              <Button variant="ghost" size="sm" iconOnly icon={Settings2} aria-label="Flow settings" onClick={() => setSettingsOpen(true)} disabled={!canEdit} />
            </Tooltip>
            {canEdit && (
              <>
                {status === 'active' ? (
                  <Button size="sm" icon={Pause} onClick={() => changeStatus('paused')} loading={statusBusy}>
                    Pause
                  </Button>
                ) : (
                  <Tooltip content={errorCount ? `Fix ${errorCount} problem${errorCount > 1 ? 's' : ''} first` : 'Start answering customers'}>
                    <Button size="sm" icon={Play} onClick={() => changeStatus('active')} loading={statusBusy}>
                      Turn on
                    </Button>
                  </Tooltip>
                )}
                <Button variant="primary" size="sm" icon={Save} onClick={save} loading={saving} disabled={!editor.dirty}>
                  Save
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          {/* Palette */}
          {canEdit && (
            <aside aria-label="Steps" className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface lg:flex">
              <p className="px-4 pt-3 text-xs text-ink-3">Click or drag a step onto the canvas</p>
              <NodeTypeList onPick={addAtCenter} draggable className="min-h-0 flex-1" />
            </aside>
          )}

          {/* Canvas */}
          <div ref={canvasRef} className="flow-canvas relative min-w-0 flex-1" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
            <ReactFlow
              nodes={editor.nodes}
              edges={editor.edges}
              nodeTypes={nodeTypes}
              onNodesChange={editor.onNodesChange}
              onEdgesChange={editor.onEdgesChange}
              onConnect={editor.connect}
              onConnectEnd={onConnectEnd}
              isValidConnection={isValidConnection}
              onPaneClick={() => setQuickAdd(null)}
              defaultEdgeOptions={EDGE_DEFAULTS}
              nodesDraggable={canEdit}
              nodesConnectable={canEdit}
              elementsSelectable
              deleteKeyCode={canEdit ? ['Backspace', 'Delete'] : null}
              fitView
              fitViewOptions={{ padding: 0.15, maxZoom: 1 }}
              minZoom={0.15}
              maxZoom={1.75}
              snapToGrid
              snapGrid={[8, 8]}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} />
              <Controls showInteractive={false} position="bottom-left" />
              <MiniMap
                position="bottom-right"
                pannable
                zoomable
                nodeColor={(n) => MINIMAP_COLORS[NODE_TYPES[n.type]?.category] ?? '#999'}
                nodeBorderRadius={6}
                className="hidden md:block"
              />
            </ReactFlow>

            {canEdit && (
              <div className="absolute top-3 left-3 lg:hidden">
                <Popover
                  placement="bottom-start"
                  label="Add a step"
                  panelClassName="w-72 h-[60vh] flex"
                  trigger={({ triggerProps }) => (
                    <Button {...triggerProps} size="sm" icon={Plus} className="shadow-float">
                      Add step
                    </Button>
                  )}
                >
                  {(close) => (
                    <NodeTypeList
                      className="w-full"
                      onPick={(t) => {
                        addAtCenter(t);
                        close();
                      }}
                    />
                  )}
                </Popover>
              </div>
            )}

            {quickAdd && (
              <div
                role="dialog"
                aria-label="Add a connected step"
                className="absolute z-20 flex h-96 w-72 animate-rise flex-col overflow-hidden rounded-card border border-line bg-surface shadow-float"
                style={{ left: Math.max(8, quickAdd.x), top: Math.max(8, quickAdd.y) }}
                onKeyDown={(e) => e.key === 'Escape' && setQuickAdd(null)}
              >
                <p className="border-b border-line px-3 py-2 text-xs font-medium text-ink-2">Add the next step</p>
                <NodeTypeList
                  autoFocus
                  className="min-h-0 flex-1"
                  onPick={(type) => {
                    editor.addNode(type, quickAdd.flowPos, quickAdd.from);
                    setQuickAdd(null);
                  }}
                />
              </div>
            )}
          </div>

          {/* Settings panel */}
          <aside aria-label={selected ? 'Step settings' : 'Flow overview'} className="hidden w-[360px] shrink-0 flex-col border-l border-line bg-surface md:flex">
            {selected ? (
              <NodeInspector
                key={selected.id}
                node={selected}
                languages={editor.meta.languages}
                variables={editor.variables}
                companyStatus={company.data}
                issues={issueMap[selected.id]}
                onChange={(data) => canEdit && editor.updateData(selected.id, data)}
                onDuplicate={() => editor.duplicate(selected.id)}
                onDelete={() => setDeleting(selected)}
                onClose={() => editor.select(null)}
              />
            ) : (
              <Overview flow={flow.data} editor={editor} company={company.data} onFocus={focusNode} errorCount={errorCount} warningCount={warningCount} />
            )}
          </aside>
        </div>
      </div>

      {settingsOpen && <FlowSettingsModal open meta={editor.meta} onClose={() => setSettingsOpen(false)} onApply={(m) => editor.setMeta(m)} />}
      <RunsModal open={runsOpen} flowId={flowId} nodes={editor.nodes} onClose={() => setRunsOpen(false)} onFocusNode={(id) => { setRunsOpen(false); focusNode(id); }} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this step?"
        description={deleting && `“${deleting.data?.label || NODE_TYPES[deleting.type].label}” and its connections will be removed.`}
        confirmLabel="Delete step"
        onConfirm={() => {
          editor.remove(deleting.id);
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      />
    </FlowEditorContext.Provider>
  );
}

/* ---------------------------------------------------------------- pieces */

function IssuesButton({ issues, onFocus }) {
  const all = [...issues.errors, ...issues.warnings];
  if (all.length === 0) return <Badge tone="accent" dot className="mr-1 hidden sm:inline-flex">No problems</Badge>;
  const hasErrors = issues.errors.length > 0;
  return (
    <Popover
      placement="bottom-end"
      label="Problems in this flow"
      panelClassName="w-80 max-h-96 overflow-y-auto p-1"
      trigger={({ triggerProps }) => (
        <Button {...triggerProps} variant="ghost" size="sm" icon={hasErrors ? CircleAlert : TriangleAlert} className={hasErrors ? 'text-danger-ink' : 'text-warning-ink'}>
          {issues.errors.length > 0 && `${issues.errors.length} to fix`}
          {issues.errors.length > 0 && issues.warnings.length > 0 && ' · '}
          {issues.warnings.length > 0 && `${issues.warnings.length} hint${issues.warnings.length > 1 ? 's' : ''}`}
        </Button>
      )}
    >
      {(close) => <IssueList items={all} onFocus={(id) => { close(); onFocus(id); }} />}
    </Popover>
  );
}

function IssueList({ items, onFocus }) {
  return (
    <ul className="flex flex-col">
      {items.map((i, k) => (
        <li key={k}>
          <button
            type="button"
            disabled={!i.nodeId}
            onClick={() => onFocus(i.nodeId)}
            className="flex w-full items-start gap-2 rounded-control px-2.5 py-2 text-left text-[13px] hover:bg-raised disabled:cursor-default"
          >
            {i.level === 'error' ? <CircleAlert aria-label="Must fix" className="mt-0.5 size-3.5 shrink-0 text-danger" /> : <TriangleAlert aria-label="Hint" className="mt-0.5 size-3.5 shrink-0 text-warning" />}
            <span className="text-ink-2">{i.message}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Overview({ flow, editor, company, onFocus, errorCount, warningCount }) {
  const start = editor.nodes.find((n) => n.type === 'start');
  const trigger = start ? NODE_TYPES.start.summary(start.data) : 'No Start step';
  const counts = editor.nodes.reduce((acc, n) => {
    const c = NODE_TYPES[n.type]?.category;
    acc[c] = (acc[c] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <section className="border-b border-line px-4 py-4">
        <h2 className="text-sm font-medium text-ink">Flow overview</h2>
        <p className="mt-1 text-[13px] leading-5 text-ink-2">{editor.meta.description || 'Select a step on the canvas to edit it.'}</p>
      </section>

      <dl className="grid grid-cols-2 gap-px border-b border-line bg-line">
        {[
          ['Runs, 7 days', flow.runs7d ?? 0],
          ['Completed', flow.completionRate == null ? '—' : `${Math.round(flow.completionRate * 100)}%`],
          ['Total runs', flow.stats?.runs ?? 0],
          ['Last run', flow.stats?.lastRunAt ? formatRelative(flow.stats.lastRunAt) : '—'],
        ].map(([k, v]) => (
          <div key={k} className="bg-surface px-4 py-3">
            <dt className="text-xs text-ink-3">{k}</dt>
            <dd className="mt-0.5 font-mono text-sm text-ink tabular">{v}</dd>
          </div>
        ))}
      </dl>

      <section className="flex flex-col gap-3 border-b border-line px-4 py-4 text-[13px]">
        <div>
          <p className="text-xs text-ink-3">Starts on</p>
          <button type="button" onClick={() => start && onFocus(start.id)} className="mt-0.5 text-left text-ink hover:underline">
            {trigger}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(counts).map(([c, n]) => (
            <span key={c} className={cn('rounded-tag px-1.5 py-0.5 text-xs', TONES[c]?.chip)}>
              {n} {c === 'send' ? 'message' : c === 'company' ? 'company data' : c} step{n > 1 ? 's' : ''}
            </span>
          ))}
        </div>
        <p className={cn('text-xs', company?.connected ? 'text-ink-3' : 'text-warning-ink')}>
          Company database: {company ? (company.connected ? `connected${company.writesEnabled ? ', bookings enabled' : ', read-only'}` : 'not connected') : 'unknown'}
        </p>
      </section>

      {(errorCount > 0 || warningCount > 0) && (
        <section className="border-b border-line px-2 py-3">
          <h3 className="px-2 pb-1 text-xs font-medium text-ink-3">
            {errorCount > 0 ? `${errorCount} to fix before going live` : 'Hints'}
          </h3>
          <IssueList items={[...editor.issues.errors, ...editor.issues.warnings]} onFocus={onFocus} />
        </section>
      )}

      <section className="px-4 py-4">
        <h3 className="flex items-center gap-1.5 text-xs font-medium text-ink-3">
          <MousePointerClick aria-hidden="true" className="size-3.5" />
          Tips
        </h3>
        <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-4 text-xs leading-5 text-ink-2">
          <li>Drag from an output dot to empty space to add the next step already connected.</li>
          <li>Every button and menu row has its own output, so each choice can go somewhere different.</li>
          <li>Connect several steps to one shared step, like “Anything else?”, to loop back to the menu.</li>
          <li>Select a step or connection and press Delete to remove it. Ctrl+S saves.</li>
          <li>Customers can type a Start keyword such as “menu” at any time to begin again.</li>
        </ul>
      </section>
    </div>
  );
}
