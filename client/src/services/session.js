export const isMock = import.meta.env.VITE_DATA_MODE === 'mock';
const key = isMock ? 'hireflow.demo.session.v1' : 'hireflow.api.session.v1';

export function getSession() {
  try { return JSON.parse(sessionStorage.getItem(key)); }
  catch { return null; }
}
export function saveSession(session) {
  if (session) sessionStorage.setItem(key, JSON.stringify(session));
  else sessionStorage.removeItem(key);
}
export function expireSession() {
  saveSession(null);
  window.dispatchEvent(new Event('hireflow:unauthorized'));
}
