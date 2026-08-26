import { useEffect, useRef, useState } from 'react';
import {
  getYoutubeStartSeconds,
  getYoutubeVideoId,
  loadYoutubeIframeApi,
  YT_ENDED,
} from '../utils/youtube';

export default function LessonPlayer({ videoUrl, fallbackUrl, title, onEnded }) {
  const mountRef = useRef(null);
  const playerRef = useRef(null);
  const endedRef = useRef(false);
  const usedFallbackRef = useRef(false);
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;

  const [activeUrl, setActiveUrl] = useState(() =>
    getYoutubeVideoId(videoUrl) ? videoUrl : fallbackUrl || videoUrl,
  );

  useEffect(() => {
    usedFallbackRef.current = false;
    setActiveUrl(getYoutubeVideoId(videoUrl) ? videoUrl : fallbackUrl || videoUrl);
  }, [videoUrl, fallbackUrl]);

  const videoId = getYoutubeVideoId(activeUrl);
  const startSeconds = getYoutubeStartSeconds(activeUrl);
  const fallbackId = getYoutubeVideoId(fallbackUrl);

  useEffect(() => {
    endedRef.current = false;
    const mountEl = mountRef.current;
    if (!mountEl || !videoId) return;

    let cancelled = false;
    let created = null;

    const destroy = () => {
      try {
        created?.destroy?.();
      } catch {
        /* ignore */
      }
      created = null;
      playerRef.current = null;
    };

    const switchToFallback = () => {
      if (cancelled || usedFallbackRef.current) return;
      if (!fallbackId || fallbackId === videoId) return;
      usedFallbackRef.current = true;
      setActiveUrl(fallbackUrl);
    };

    void loadYoutubeIframeApi()
      .then(() => {
        if (cancelled || !window.YT?.Player) {
          switchToFallback();
          return;
        }

        const origin =
          typeof window !== 'undefined' && window.location?.origin
            ? window.location.origin
            : undefined;

        created = new window.YT.Player(mountEl, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            start: startSeconds || undefined,
            ...(origin ? { origin } : {}),
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              playerRef.current = e.target;
              try {
                e.target.playVideo();
              } catch {
                /* ignore */
              }
            },
            onStateChange: (e) => {
              if (cancelled) return;
              if (e.data === YT_ENDED && !endedRef.current) {
                endedRef.current = true;
                onEndedRef.current?.();
              }
            },
            onError: () => {
              switchToFallback();
            },
          },
        });
        playerRef.current = created;
      })
      .catch(() => {
        switchToFallback();
      });

    return () => {
      cancelled = true;
      destroy();
    };
  }, [videoId, startSeconds, fallbackId, fallbackUrl]);

  if (!videoId) {
    return (
      <div className="lesson-player lesson-player-error">
        <p>Could not load this video.</p>
        <p className="lesson-player-hint">{title}</p>
      </div>
    );
  }

  return (
    <div className="lesson-player">
      <div className="lesson-player-frame">
        <div ref={mountRef} className="lesson-player-mount" />
      </div>
    </div>
  );
}
