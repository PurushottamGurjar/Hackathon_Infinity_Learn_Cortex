import { useEffect, useMemo, useRef, useState } from 'react';

const LABEL_DELAY_MS = 80;

/**
 * Expand first (width), then fade labels in.
 * On collapse, hide labels immediately, then shrink width.
 */
export function useSidebarAnimation(expanded, isMobile = false) {
  const [animatedExpanded, setAnimatedExpanded] = useState(expanded || isMobile);
  const [labelsVisible, setLabelsVisible] = useState(expanded || isMobile);
  const timeoutRef = useRef(undefined);

  useEffect(() => {
    if (isMobile) {
      setAnimatedExpanded(true);
      setLabelsVisible(true);
      return undefined;
    }

    if (expanded) {
      setAnimatedExpanded(true);
      timeoutRef.current = setTimeout(() => setLabelsVisible(true), LABEL_DELAY_MS);
    } else {
      setLabelsVisible(false);
      setAnimatedExpanded(false);
    }

    return () => clearTimeout(timeoutRef.current);
  }, [expanded, isMobile]);

  return useMemo(
    () => ({ animatedExpanded, showLabels: labelsVisible || isMobile }),
    [animatedExpanded, labelsVisible, isMobile],
  );
}
