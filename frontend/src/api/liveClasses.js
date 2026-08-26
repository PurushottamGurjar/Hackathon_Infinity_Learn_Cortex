import API_BASE_URL from './config';

/**
 * Live classes student-portal API.
 * Proxied via Vite: /api/live-classes → http://127.0.0.1:8080/live-classes
 */

export async function fetchLiveClasses({
  subject,
  teacherId,
  upcomingOnly = false,
  limit = 50,
} = {}) {
  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (teacherId) params.set('teacherId', teacherId);
  params.set('upcomingOnly', String(upcomingOnly));
  params.set('limit', String(limit));

  const res = await fetch(`${API_BASE_URL}/live-classes?${params.toString()}`);
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = data?.detail;
    throw new Error(
      typeof detail === 'string' ? detail : 'Failed to load live classes',
    );
  }
  return Array.isArray(data) ? data : [];
}

function toDate(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function getClassWindow(cls) {
  const start = toDate(cls?.scheduledAt);
  if (!start) return { start: null, end: null };
  const duration = Math.max(0, Number(cls?.durationMinutes) || 0);
  const end = new Date(start.getTime() + duration * 60_000);
  return { start, end };
}

/**
 * Split classes into ongoing / upcoming / past using scheduledAt + duration.
 */
export function partitionLiveClasses(classes, now = new Date()) {
  const ongoing = [];
  const upcoming = [];
  const past = [];
  const t = now.getTime();

  for (const cls of classes || []) {
    const { start, end } = getClassWindow(cls);
    if (!start || !end) continue;
    if (t < start.getTime()) upcoming.push(cls);
    else if (t < end.getTime()) ongoing.push(cls);
    else past.push(cls);
  }

  upcoming.sort(
    (a, b) =>
      new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
  );
  ongoing.sort(
    (a, b) =>
      new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
  );
  past.sort(
    (a, b) =>
      new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime(),
  );

  return { ongoing, upcoming, past };
}

export function formatClassWhen(cls) {
  const { start, end } = getClassWindow(cls);
  if (!start) return 'Schedule TBD';
  const date = start.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const startTime = start.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  if (!end) return `${date} · ${startTime}`;
  const endTime = end.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${date} · ${startTime} – ${endTime}`;
}

export function remainingMsUntilStart(cls, now = new Date()) {
  const { start } = getClassWindow(cls);
  if (!start) {
    const mins = Number(cls?.startsInMinutes);
    if (Number.isFinite(mins)) return Math.max(0, mins) * 60_000;
    return 0;
  }
  return start.getTime() - now.getTime();
}

export function isClassOngoing(cls, now = new Date()) {
  const { start, end } = getClassWindow(cls);
  if (!start || !end) return false;
  const t = now.getTime();
  return t >= start.getTime() && t < end.getTime();
}

export function formatCountdownFromMs(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hh = String(Math.floor(total / 3600)).padStart(2, '0');
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}
