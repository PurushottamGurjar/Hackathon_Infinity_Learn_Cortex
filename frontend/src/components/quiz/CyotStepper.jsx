/**
 * OneApp Stepper — same SVG bump + centered dots as
 * packages/ui/src/components/stepper/index.tsx
 */
export default function CyotStepper({
  totalSteps = 3,
  currentStep = 1,
  activeColor = '#3395FF',
  inactiveColor = '#FFFFFF',
  height = 64,
  gap = 25,
  extraActive = 20,
  dotRadius = 15,
}) {
  const dotDiameter = dotRadius * 2;
  const activeIndex = Math.min(Math.max(currentStep - 1, 0), totalSteps - 1);

  const rel = new Array(totalSteps).fill(0);
  for (let i = activeIndex + 1; i < totalSteps; i++) {
    const spacing = i === activeIndex + 1 ? gap + extraActive : gap;
    rel[i] = rel[i - 1] + dotDiameter + spacing;
  }
  for (let i = activeIndex - 1; i >= 0; i--) {
    const spacing = i === activeIndex - 1 ? gap + extraActive : gap;
    rel[i] = rel[i + 1] - dotDiameter - spacing;
  }

  const leftExtent = -rel[0] + dotRadius;
  const rightExtent = rel[totalSteps - 1] + dotRadius;
  const halfWidth = Math.max(leftExtent, rightExtent);
  const totalWidth = halfWidth * 2;
  const centerX = halfWidth;
  const cy = height / 2;
  const scale = height / 63.883;
  const halfBump = (111.258 * scale) / 2;
  const bumpX = centerX - halfBump;
  const cxList = rel.map((r) => centerX + r);

  return (
    <div className="cyot-stepper-shell" aria-label={`Step ${currentStep} of ${totalSteps}`}>
      <svg
        width={totalWidth}
        height={height}
        viewBox={`0 0 ${totalWidth} ${height}`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        overflow="visible"
      >
        <g transform={`translate(${bumpX}, 0) scale(${scale})`}>
          <path
            d="M0 63.8828C10.758 63.8828 18.629 47.0694 18.629 36.3115C18.629 16.2573 34.886 0 54.941 0H56.317C76.372 0 92.629 16.2573 92.629 36.3115C92.629 47.0694 100.5 63.8828 111.258 63.8828Z"
            fill="white"
          />
        </g>
        {cxList.map((cx, i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={dotRadius}
            fill={i === activeIndex ? activeColor : inactiveColor}
            stroke={i === activeIndex ? 'none' : '#D5DEED'}
            strokeWidth={i === activeIndex ? 0 : 1.5}
          />
        ))}
      </svg>
    </div>
  );
}
