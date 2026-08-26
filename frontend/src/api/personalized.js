import API_BASE_URL from './config';

export async function fetchPersonalizedCoach(studentId) {
  const res = await fetch(
    `${API_BASE_URL}/recommendations/${encodeURIComponent(studentId)}/coach`,
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    throw new Error(typeof detail === 'string' ? detail : 'Failed to load coach');
  }
  return data;
}
