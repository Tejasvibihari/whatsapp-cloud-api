import { STORAGE_KEYS } from '@/config/app';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Simulates a network call: waits 300–700ms, optionally fails, and returns a deep copy
 * so callers can never mutate the mock store by accident.
 *
 * To preview error states: localStorage.setItem('relay.mock.fail', 'all')  (or a service name)
 */
export async function mockRequest(service, produce, { ms } = {}) {
  await sleep(ms ?? 300 + Math.random() * 400);
  const failing = localStorage.getItem(STORAGE_KEYS.mockFail);
  if (failing === 'all' || failing === service) {
    throw new Error(`The ${service} service did not respond (mock failure is switched on).`);
  }
  const result = typeof produce === 'function' ? produce() : produce;
  return result === undefined ? undefined : structuredClone(result);
}

/** Error with a field map, mirroring a 422 from the real API. */
export class ValidationError extends Error {
  constructor(message, fields = {}) {
    super(message);
    this.name = 'ValidationError';
    this.fields = fields;
  }
}

let seq = 1000;
export const newId = (prefix) => `${prefix}_${(++seq).toString(36)}`;
