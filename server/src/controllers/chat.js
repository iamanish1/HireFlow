import { z } from 'zod';
import { runAgent } from '../services/agent.js';
import { HttpError, send } from '../utils/http.js';
import { requiredText } from '../utils/validation.js';

const schema = z.strictObject({
  message: requiredText(2000),
  history: z.array(requiredText(1200)).max(6).default([]),
});

export function chat(config, complete) {
  const active = new Set();
  return async (req, res) => {
    const input = schema.parse(req.body);
    const id = String(req.user._id);
    if (active.has(id) || active.size >= 12) throw new HttpError(429, 'Chat is busy. Try again shortly.');
    active.add(id);
    try {
      return send(res, await runAgent({ ...input, config, complete, user: req.user }));
    } finally {
      active.delete(id);
    }
  };
}
