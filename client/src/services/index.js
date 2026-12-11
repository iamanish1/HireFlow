import { isMock } from './session.js';
import { real } from './real.js';

const demo = import.meta.env.VITE_DATA_MODE === 'mock' ? await import('./mock/index.js') : null;

export const services = isMock ? demo.mock : real;
export const demoOptions = () => demo?.getDemoAccounts() ?? [];
