import Groq from 'groq-sdk';

export function configureGroq(config) {
  if (!config.GROQ_API_KEY || !config.GROQ_MODEL) return undefined;
  const groq = new Groq({ apiKey: config.GROQ_API_KEY, timeout: 9000, maxRetries: 0 });
  return (input, signal) => groq.chat.completions.create({ model: config.GROQ_MODEL, ...input }, { signal });
}
