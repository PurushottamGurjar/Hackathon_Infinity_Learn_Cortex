/**
 * YouTube helpers — same URL parsing approach as OneApp live-class player.
 */

/** Subject-specific lesson videos when catalog URL is missing or fails to load. */
export const DEFAULT_SUBJECT_VIDEO_URLS = {
  Biology: 'https://www.youtube.com/watch?v=3tisOnOkwzo',
  Physics: 'https://www.youtube.com/watch?v=ZAqIoDhornk',
  Maths: 'https://www.youtube.com/watch?v=1srQ7Mq_ToI',
  Mathematics: 'https://www.youtube.com/watch?v=1srQ7Mq_ToI',
  Chemistry: 'https://www.youtube.com/watch?v=5iTOphGnCtg',
};

export function getDefaultSubjectVideoUrl(subject) {
  const key = String(subject || '')
    .trim()
    .toLowerCase();

  if (key === 'math' || key === 'maths' || key === 'mathematics' || key.includes('math')) {
    return DEFAULT_SUBJECT_VIDEO_URLS.Maths;
  }
  if (key === 'chem' || key === 'chemistry' || key.includes('chem')) {
    return DEFAULT_SUBJECT_VIDEO_URLS.Chemistry;
  }
  if (key === 'phys' || key === 'physics' || key.includes('physic')) {
    return DEFAULT_SUBJECT_VIDEO_URLS.Physics;
  }
  if (key === 'bio' || key === 'biology' || key.includes('bio')) {
    return DEFAULT_SUBJECT_VIDEO_URLS.Biology;
  }

  return DEFAULT_SUBJECT_VIDEO_URLS.Physics;
}

/** Prefer a playable catalog URL; otherwise the subject default. */
export function resolveLessonVideoUrl(url, subject) {
  if (getYoutubeVideoId(url)) return url;
  return getDefaultSubjectVideoUrl(subject);
}

export function getYoutubeVideoId(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    const parsed = new URL(url);
    if (parsed.searchParams.get('v')) {
      return parsed.searchParams.get('v');
    }
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
    if (parsed.pathname.includes('/embed/')) {
      return parsed.pathname.split('/embed/')[1]?.split(/[?/]/)[0] || null;
    }
    if (parsed.pathname.includes('/shorts/')) {
      return parsed.pathname.split('/shorts/')[1]?.split(/[?/]/)[0] || null;
    }
    if (parsed.pathname.includes('/live/')) {
      return parsed.pathname.split('/live/')[1]?.split(/[?/]/)[0] || null;
    }
    return null;
  } catch {
    return null;
  }
}

/** Start time in seconds from `t` / `start` query (e.g. &t=74s). */
export function getYoutubeStartSeconds(url) {
  if (!url || typeof url !== 'string') return 0;
  try {
    const parsed = new URL(url);
    const raw = parsed.searchParams.get('t') || parsed.searchParams.get('start');
    if (!raw) return 0;
    if (/^\d+$/.test(raw)) return Number(raw);
    const m = raw.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/);
    if (!m) return 0;
    return (
      (Number(m[1]) || 0) * 3600 +
      (Number(m[2]) || 0) * 60 +
      (Number(m[3]) || 0)
    );
  } catch {
    return 0;
  }
}

let iframeApiPromise = null;

export function loadYoutubeIframeApi() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('no window'));
  }
  if (window.YT?.Player) {
    return Promise.resolve();
  }
  if (!iframeApiPromise) {
    iframeApiPromise = new Promise((resolve) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        try {
          previous?.();
        } finally {
          resolve();
        }
      };

      const existing = document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]',
      );
      if (!existing) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.body.appendChild(tag);
      } else if (window.YT?.Player) {
        resolve();
      }
    });
  }
  return iframeApiPromise;
}

export const YT_ENDED = 0;
export const YT_PLAYING = 1;
export const YT_PAUSED = 2;
