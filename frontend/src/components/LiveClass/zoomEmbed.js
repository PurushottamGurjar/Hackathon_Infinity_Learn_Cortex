/** Integrated Zoom web client join link for live classes. */
export const LIVE_ZOOM_JOIN_URL =
  'https://app.zoom.us/wc/71563704871/join?pwd=CCKBVKRulaSNhRY70lFmi4q77L7bWJ.1&fromPWA=1';

/**
 * Normalize any Zoom meeting URL to the app.zoom.us web client join format.
 * Supports:
 * - https://zoom.us/j/{id}?pwd=...
 * - https://zoom.us/wc/join/{id}?pwd=...
 * - https://app.zoom.us/wc/{id}/join?pwd=...
 */
export function toZoomEmbedUrl(link) {
  const source = link || LIVE_ZOOM_JOIN_URL;
  try {
    const url = new URL(source);
    const joinMatch =
      url.pathname.match(/\/wc\/(\d+)\/join\/?/i) ||
      url.pathname.match(/\/wc\/join\/(\d+)/i) ||
      url.pathname.match(/\/j\/(\d+)/i);

    if (joinMatch) {
      const meetingId = joinMatch[1];
      const embed = new URL(`https://app.zoom.us/wc/${meetingId}/join`);
      url.searchParams.forEach((value, key) => {
        embed.searchParams.set(key, value);
      });
      if (!embed.searchParams.has('fromPWA')) {
        embed.searchParams.set('fromPWA', '1');
      }
      return embed.toString();
    }

    return url.toString();
  } catch {
    return LIVE_ZOOM_JOIN_URL;
  }
}

/** Prefer class zoomLink when valid; otherwise use the integrated join link. */
export function resolveZoomJoinUrl(zoomLink) {
  if (typeof zoomLink !== 'string') return LIVE_ZOOM_JOIN_URL;
  const trimmed = zoomLink.trim();
  if (!trimmed || trimmed.toLowerCase() === 'string') {
    return LIVE_ZOOM_JOIN_URL;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return LIVE_ZOOM_JOIN_URL;
    }
    return toZoomEmbedUrl(trimmed);
  } catch {
    return LIVE_ZOOM_JOIN_URL;
  }
}
