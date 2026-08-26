import API_BASE_URL from './config';

const STORAGE_KEY = 'cortex-auth-user';
const STUDENT_ID_KEY = 'studentId';
const COURSE_KEY = 'course';
const TARGET_EXAM_KEY = 'targetExam';

/** Normalize auth user so studentId + course (JEE/NEET) are always present. */
export function normalizeAuthUser(user) {
  if (!user || typeof user !== 'object') return null;
  const studentId = user.studentId || user.student_id || null;
  const course = user.course || user.stream || null;
  const targetExam = user.targetExam || user.target_exam || null;
  return {
    ...user,
    studentId,
    stream: user.stream || course,
    course,
    targetExam,
  };
}

export async function signup({
  name,
  email,
  password,
  phone,
  grade,
  stream,
  targetRank,
  targetExam,
  dailyStudyHours,
}) {
  const res = await fetch(`${API_BASE_URL}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      email,
      password,
      phone: phone || undefined,
      grade,
      stream,
      targetRank: Number(targetRank) || 1000,
      targetExam,
      dailyStudyHours: Number(dailyStudyHours) || 2,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    const message =
      typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail.map((d) => d.msg).join(', ')
          : 'Signup failed';
    throw new Error(message);
  }
  return data;
}

export async function checkPhone(phone) {
  const res = await fetch(`${API_BASE_URL}/auth/check-phone`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    const message =
      typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail.map((d) => d.msg).join(', ')
          : 'Phone check failed';
    throw new Error(message);
  }
  return data;
}

export async function login({ email, password }) {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    const message =
      typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail.map((d) => d.msg).join(', ')
          : 'Login failed';
    throw new Error(message);
  }
  return data;
}

/** Demo OTP is always 1111. Returns { valid, exists, user?, message }. */
export async function verifyOtp({ phone, otp }) {
  const res = await fetch(`${API_BASE_URL}/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, otp }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    const message =
      typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail.map((d) => d.msg).join(', ')
          : 'Invalid OTP';
    throw new Error(message);
  }
  return data;
}

export function saveUser(user) {
  const normalized = normalizeAuthUser(user);
  if (!normalized) {
    clearUser();
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  if (normalized.studentId) {
    localStorage.setItem(STUDENT_ID_KEY, String(normalized.studentId));
  } else {
    localStorage.removeItem(STUDENT_ID_KEY);
  }
  if (normalized.course) {
    localStorage.setItem(COURSE_KEY, String(normalized.course));
  } else {
    localStorage.removeItem(COURSE_KEY);
  }
  if (normalized.targetExam) {
    localStorage.setItem(TARGET_EXAM_KEY, String(normalized.targetExam));
  } else {
    localStorage.removeItem(TARGET_EXAM_KEY);
  }
}

export function loadUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return normalizeAuthUser(raw ? JSON.parse(raw) : null);
  } catch {
    return null;
  }
}

export function getStoredStudentId() {
  return localStorage.getItem(STUDENT_ID_KEY) || loadUser()?.studentId || null;
}

export function getStoredCourse() {
  return localStorage.getItem(COURSE_KEY) || loadUser()?.course || null;
}

export function getStoredTargetExam() {
  return localStorage.getItem(TARGET_EXAM_KEY) || loadUser()?.targetExam || null;
}

export function clearUser() {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(STUDENT_ID_KEY);
  localStorage.removeItem(COURSE_KEY);
  localStorage.removeItem(TARGET_EXAM_KEY);
}
