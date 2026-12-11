import { createContext } from 'react';

/** Editor state the canvas nodes need without copying it into every node's data. */
export const FlowEditorContext = createContext({ issues: {} });
