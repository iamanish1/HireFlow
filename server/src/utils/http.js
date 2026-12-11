export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function requireRecord(record, label) {
  if (!record) throw new HttpError(404, label + ' not found');
  return record;
}

export function send(res, data, status = 200) {
  return res.status(status).json({ success: true, data });
}

export async function paginate(model, filter, { page, limit }, projection = null) {
  const [data, total] = await Promise.all([
    model.find(filter, projection).sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit).limit(limit).lean(),
    model.countDocuments(filter),
  ]);
  return { success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export function literalRegex(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}
