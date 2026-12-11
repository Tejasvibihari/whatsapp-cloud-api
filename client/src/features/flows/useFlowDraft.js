import { useEffect, useState } from 'react';
import { STEP_META } from './stepMeta';

let localSeq = 0;

/** Local editable copy of a flow: name + steps, with dirty tracking. */
export function useFlowDraft(flow) {
  const [name, setName] = useState('');
  const [steps, setSteps] = useState([]);
  const [baseline, setBaseline] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    if (!flow) return;
    setName(flow.name);
    setSteps(flow.steps);
    setBaseline(JSON.stringify({ name: flow.name, steps: flow.steps }));
    setSelectedId(flow.steps[0]?.id ?? null);
  }, [flow]);

  const dirty = Boolean(flow) && JSON.stringify({ name, steps }) !== baseline;

  return {
    name,
    setName,
    steps,
    dirty,
    selectedId,
    setSelectedId,
    selected: steps.find((s) => s.id === selectedId) ?? null,
    markSaved: () => setBaseline(JSON.stringify({ name, steps })),

    add(type) {
      const step = { id: `new_${++localSeq}`, type, config: { ...STEP_META[type].defaults } };
      setSteps((list) => [...list, step]);
      setSelectedId(step.id);
    },
    update(id, config) {
      setSteps((list) => list.map((s) => (s.id === id ? { ...s, config } : s)));
    },
    move(id, delta) {
      setSteps((list) => {
        const i = list.findIndex((s) => s.id === id);
        const j = i + delta;
        if (j < 1 || j >= list.length) return list; // index 0 is the trigger and never moves
        const next = [...list];
        [next[i], next[j]] = [next[j], next[i]];
        return next;
      });
    },
    remove(id) {
      setSteps((list) => list.filter((s) => s.id !== id));
      setSelectedId((cur) => (cur === id ? null : cur));
    },
  };
}
