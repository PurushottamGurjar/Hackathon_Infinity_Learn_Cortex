import API_BASE_URL from './config';

/**
 * Quiz module + CYOT APIs
 */

export async function fetchQuizCatalog(type) {
  const params = new URLSearchParams();
  if (type && type !== 'all') params.set('type', type);
  const qs = params.toString();
  const res = await fetch(`${API_BASE_URL}/quiz/catalog${qs ? `?${qs}` : ''}`, {
    headers: { accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.detail === 'string' ? data.detail : 'Failed to load quiz catalog',
    );
  }
  return data;
}

export async function startQuizPack(quizId) {
  const res = await fetch(`${API_BASE_URL}/quiz/start/${encodeURIComponent(quizId)}`, {
    headers: { accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.detail === 'string' ? data.detail : 'Failed to start quiz',
    );
  }
  return data;
}

export async function fetchQuiz(chapter, limit = 3) {
  const params = new URLSearchParams({ limit: String(limit) });
  const res = await fetch(
    `${API_BASE_URL}/quiz/chapter/${encodeURIComponent(chapter)}?${params.toString()}`,
    { headers: { accept: 'application/json' } },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.detail === 'string' ? data.detail : 'Failed to load quiz',
    );
  }
  return data;
}

export async function submitQuiz(payload) {
  const res = await fetch(`${API_BASE_URL}/quiz/submit`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.detail === 'string' ? data.detail : 'Failed to submit quiz',
    );
  }
  return data;
}

export async function fetchCyotMeta(studentId) {
  const params = new URLSearchParams();
  if (studentId) params.set('studentId', studentId);
  const qs = params.toString();
  const res = await fetch(`${API_BASE_URL}/quiz/cyot/meta${qs ? `?${qs}` : ''}`, {
    headers: { accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.detail === 'string' ? data.detail : 'Failed to load CYOT meta',
    );
  }
  return data;
}

export async function fetchCyotAttempted(studentId) {
  const params = new URLSearchParams({ studentId });
  const res = await fetch(`${API_BASE_URL}/quiz/cyot/attempted?${params}`, {
    headers: { accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.detail === 'string' ? data.detail : 'Failed to load attempted CYOTs',
    );
  }
  return data;
}

export async function createCyotTest(payload) {
  const res = await fetch(`${API_BASE_URL}/quiz/cyot/create`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.detail === 'string' ? data.detail : 'Failed to create CYOT',
    );
  }
  return data;
}
