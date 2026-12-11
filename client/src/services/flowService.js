import { mockRequest, newId } from './mock/request';
import { flows } from './mock/data/flows';

/**
 * Real API:
 *   list:      GET   /flows
 *   get:       GET   /flows/:id
 *   create:    POST  /flows
 *   save:      PUT   /flows/:id         { name, steps }
 *   setStatus: PATCH /flows/:id/status  { status }
 */
export const flowService = {
  list() {
    return mockRequest('flows', () =>
      flows.map(({ steps, ...f }) => ({ ...f, stepCount: steps.length })),
    );
  },

  get(id) {
    return mockRequest('flows', () => {
      const flow = flows.find((f) => f.id === id);
      if (!flow) throw new Error('This flow does not exist or was deleted.');
      return flow;
    });
  },

  create() {
    return mockRequest('flows', () => {
      const flow = {
        id: newId('fl'),
        name: 'Untitled flow',
        status: 'draft',
        trigger: 'Inbound message',
        runs7d: 0,
        completionRate: null,
        updatedAt: new Date().toISOString(),
        updatedBy: 'You',
        steps: [{ id: newId('s'), type: 'trigger', config: { event: 'message.received' } }],
      };
      flows.unshift(flow);
      return flow;
    });
  },

  save(id, { name, steps }) {
    return mockRequest('flows', () => {
      const flow = flows.find((f) => f.id === id);
      Object.assign(flow, { name, steps, updatedAt: new Date().toISOString(), updatedBy: 'You' });
      return flow;
    }, { ms: 700 });
  },

  setStatus(id, status) {
    return mockRequest('flows', () => {
      const flow = flows.find((f) => f.id === id);
      flow.status = status;
      return { id, status };
    }, { ms: 350 });
  },
};
