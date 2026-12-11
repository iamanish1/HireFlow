import { isMock } from './session.js';
import { mock, getDemoAccounts } from './mock/index.js';
import { real } from './real.js';

export const services = isMock ? mock : real;
export const demoOptions = isMock ? getDemoAccounts : () => [];
