export const stages = ['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'];
export const jobStatuses = ['open', 'closed', 'draft'];
export const employmentTypes = ['full-time', 'part-time', 'internship', 'contract'];

export const label = (value) => typeof value === 'string'
  ? value.replaceAll('_', ' ').replace(/^./, (first) => first.toUpperCase())
  : '—';
export const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
export const notice = (days) => days == null ? 'Unknown' : days === 0 ? 'Immediate' : days + (days === 1 ? ' day' : ' days');
export const experience = (years) => years == null ? 'Not specified' : years === 0 ? 'Fresher' : years + (years === 1 ? ' year' : ' years');
export const date = (value, withTime = false) => value ? new Intl.DateTimeFormat('en', {
  month: 'short', day: 'numeric', year: 'numeric', ...(withTime && { hour: 'numeric', minute: '2-digit' }),
}).format(new Date(value)) : '—';
export const fileSize = (bytes) => bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
export const errorText = (error) => error?.status ? error.message : 'Something went wrong. Please try again.';
