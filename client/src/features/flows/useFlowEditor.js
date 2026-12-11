import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEdgesState, useNodesState } from '@xyflow/react';
import { NODE_TYPES, collectVariables, uid } from './nodeCatalog';
import { validateFlow } from './flowValidation';

const toCanvasNode = (n) => ({
  id: n.id,
  type: n.type,
  position: n.position || { x: 0, y: 0 },
  data: n.data || {},
  deletable: n.type !== 'start',
});

const toCanvasEdge = (e) => ({ id: e.id, source: e.source, sourceHandle: e.sourceHandle, target: e.target });

/** The parts of the graph the server stores (React Flow adds sizes, selection...). */
const plainNode = (n) => ({ id: n.id, type: n.type, position: { x: Math.round(n.position.x), y: Math.round(n.position.y) }, data: n.data });
const plainEdge = (e) => ({ id: e.id, source: e.source, sourceHandle: e.sourceHandle ?? 'next', target: e.target });

const snapshot = (meta, nodes, edges) => JSON.stringify({ meta, nodes: nodes.map(plainNode), edges: edges.map(plainEdge) });

/** Editable copy of a flow on the canvas, with dirty tracking and validation. */
export function useFlowEditor(flow) {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [meta, setMeta] = useState({ name: '', description: '', languages: ['en'], settings: {} });
  const [baseline, setBaseline] = useState(null);
  // The canvas is loaded once per flow. Later changes to `flow` (status, "saved at"
  // after a save) must not reset it to the copy fetched when the page opened.
  const loadedId = useRef(null);

  useEffect(() => {
    if (!flow || loadedId.current === flow.id) return;
    loadedId.current = flow.id;
    const m = { name: flow.name, description: flow.description || '', languages: flow.languages?.length ? flow.languages : ['en'], settings: flow.settings || {} };
    const n = (flow.nodes || []).map(toCanvasNode);
    const e = (flow.edges || []).map(toCanvasEdge);
    setMeta(m);
    setNodes(n);
    setEdges(e);
    setBaseline(snapshot(m, n, e));
  }, [flow, setNodes, setEdges]);

  const dirty = baseline !== null && snapshot(meta, nodes, edges) !== baseline;
  const issues = useMemo(() => validateFlow(nodes, edges), [nodes, edges]);
  const variables = useMemo(() => collectVariables(nodes), [nodes]);
  const selected = useMemo(() => {
    const sel = nodes.filter((n) => n.selected);
    return sel.length === 1 ? sel[0] : null;
  }, [nodes]);

  const select = useCallback((id) => setNodes((list) => list.map((n) => (n.selected === (n.id === id) ? n : { ...n, selected: n.id === id }))), [setNodes]);

  /** Replaces a node's data and drops connections whose output no longer exists (e.g. a removed button). */
  const updateData = useCallback(
    (id, data) => {
      setNodes((list) => list.map((n) => (n.id === id ? { ...n, data } : n)));
      setEdges((list) => {
        const node = nodes.find((n) => n.id === id);
        if (!node) return list;
        const valid = new Set(NODE_TYPES[node.type].outputs(data).map((o) => o.id));
        return list.filter((e) => e.source !== id || valid.has(String(e.sourceHandle)));
      });
    },
    [nodes, setNodes, setEdges],
  );

  const connect = useCallback(
    (c) =>
      setEdges((list) => [
        // One output leads to one step: a new connection replaces the old one.
        ...list.filter((e) => !(e.source === c.source && e.sourceHandle === c.sourceHandle)),
        { id: uid('e'), source: c.source, sourceHandle: c.sourceHandle ?? 'next', target: c.target },
      ]),
    [setEdges],
  );

  const addNode = useCallback(
    (type, position, from) => {
      const node = { id: uid(type.slice(0, 3)), type, position, data: NODE_TYPES[type].defaults(), deletable: true, selected: true };
      setNodes((list) => [...list.map((n) => (n.selected ? { ...n, selected: false } : n)), node]);
      if (from) connect({ source: from.nodeId, sourceHandle: from.handleId, target: node.id });
      return node;
    },
    [setNodes, connect],
  );

  const duplicate = useCallback(
    (id) => {
      const src = nodes.find((n) => n.id === id);
      if (!src || src.type === 'start') return;
      const data = structuredClone(src.data);
      // Fresh option ids so the copy gets its own outputs.
      if (Array.isArray(data.options)) {
        const map = {};
        data.options = data.options.map((o) => {
          const nid = uid('o');
          map[o.id] = nid;
          return { ...o, id: nid };
        });
        for (const t of Object.values(data.i18n || {})) {
          if (t.options) t.options = Object.fromEntries(Object.entries(t.options).map(([k, v]) => [map[k] ?? k, v]));
        }
      }
      const copy = { id: uid(src.type.slice(0, 3)), type: src.type, position: { x: src.position.x + 40, y: src.position.y + 60 }, data, deletable: true, selected: true };
      setNodes((list) => [...list.map((n) => (n.selected ? { ...n, selected: false } : n)), copy]);
    },
    [nodes, setNodes],
  );

  const remove = useCallback(
    (id) => {
      setNodes((list) => list.filter((n) => n.id !== id || n.type === 'start'));
      setEdges((list) => list.filter((e) => e.source !== id && e.target !== id));
    },
    [setNodes, setEdges],
  );

  return {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    meta,
    setMeta: (patch) => setMeta((m) => ({ ...m, ...patch })),
    dirty,
    issues,
    variables,
    selected,
    select,
    updateData,
    connect,
    addNode,
    duplicate,
    remove,
    payload: () => ({ ...meta, nodes: nodes.map(plainNode), edges: edges.map(plainEdge) }),
    markSaved: (saved) => {
      if (saved) {
        const m = { name: saved.name, description: saved.description || '', languages: saved.languages, settings: saved.settings };
        setMeta(m);
        setBaseline(snapshot(m, nodes, edges));
      } else setBaseline(snapshot(meta, nodes, edges));
    },
  };
}
