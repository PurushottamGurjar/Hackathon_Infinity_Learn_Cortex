/** OneApp sidebar SVGs inlined so color follows CSS `currentColor`. */

import personalizedLearningIconUrl from './personalized-learning.png';

export function HomeIcon({ className, width = 20, height = 17 }) {
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 20 17"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M10 2.69L15 7.19V15H13V9H7V15H5V7.19L10 2.69ZM10 0L0 9H3V17H9V11H11V17H17V9H20L10 0Z" />
    </svg>
  );
}

/** Used for Roadmap (closest OneApp match: Learn / open book). */
export function LearnIcon({ className, width = 22, height = 20 }) {
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 22 20"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M21.47 4.7C21 4.46 20.51 4.26 20 4.09V16.12C18.86 15.71 17.69 15.5 16.5 15.5C14.6 15.5 12.72 16.04 11 17.08V4.98C9.38 4.05 7.51 3.5 5.5 3.5C3.71 3.5 2.02 3.94 0.53 4.7C0.2 4.86 0 5.21 0 5.58V17.66C0 18.24 0.47 18.65 1 18.65C1.16 18.65 1.32 18.61 1.48 18.53C2.69 17.9 4.05 17.5 5.5 17.5C7.57 17.5 9.48 18.32 11 19.5C12.52 18.32 14.43 17.5 16.5 17.5C17.95 17.5 19.31 17.9 20.52 18.54C20.68 18.62 20.84 18.66 21 18.66C21.52 18.66 22 18.25 22 17.67V5.58C22 5.21 21.8 4.86 21.47 4.7ZM9 16.12C7.86 15.71 6.69 15.5 5.5 15.5C4.31 15.5 3.14 15.71 2 16.12V6.21C3.11 5.74 4.28 5.5 5.5 5.5C6.7 5.5 7.89 5.75 9 6.22V16.12ZM18 0L13 5V14.5L18 10V0Z" />
    </svg>
  );
}

export function WindowIcon({ className, width = 17, height = 14 }) {
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 17 14"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M2 1H4.83301V12.333H2C1.44772 12.333 1 11.8853 1 11.333V2C1 1.44772 1.44771 1 2 1ZM14.667 1C15.2191 1.00017 15.667 1.44782 15.667 2V11.333C15.667 11.8852 15.2191 12.3328 14.667 12.333H6.83301V1H14.667Z"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}

/** Journey — path mark */
export function JourneyIcon({ className, width = 20, height = 20 }) {
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M4 16C4 16 5.5 14 8 14C10.5 14 11.5 16 14 16C16.5 16 18 14 18 14V4C18 4 16.5 6 14 6C11.5 6 10.5 4 8 4C5.5 4 4 6 4 6V16Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="10" r="1.4" fill="currentColor" />
      <circle cx="14" cy="10" r="1.4" fill="currentColor" />
    </svg>
  );
}

/** Plan / clipboard */
export function PlanIcon({ className, width = 18, height = 20 }) {
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 18 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M6 2H12V4H15C15.55 4 16 4.45 16 5V17C16 17.55 15.55 18 15 18H3C2.45 18 2 17.55 2 17V5C2 4.45 2.45 4 3 4H6V2Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M6 8.5H12M6 12H10"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PersonalizedIcon({ className, width = 20, height = 20 }) {
  return (
    <img
      className={`il-personalized-icon${className ? ` ${className}` : ''}`}
      src={personalizedLearningIconUrl}
      width={width}
      height={height}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}

/** Live Class — video / broadcast mark */
export function LiveClassIcon({ className, width = 20, height = 20 }) {
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="2"
        y="4"
        width="12"
        height="12"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M14 8.5L18 6V14L14 11.5V8.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="10" r="1.5" fill="currentColor" />
    </svg>
  );
}

/** Collapsed Infinity Learn mark (OneApp il_logo). */
export function IlMarkIcon({ className, width = 29, height = 32 }) {
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M15.8409 15.4665L5.22626 0.553318C5.22626 0.553318 4.89432 0.102138 5.51569 0H14.7428C14.7428 0 16.641 0.161754 17.8327 2.3919L27.145 15.5602C27.145 15.5602 27.2472 15.7049 27.2216 15.8241H16.0962C16.0962 15.8241 15.9005 15.5516 15.8409 15.475V15.4665Z"
        fill="currentColor"
      />
      <path
        d="M15.8409 16.1822L5.22626 31.4469C5.22626 31.4469 4.89432 31.898 5.51569 32.0001H14.7428C14.7428 32.0001 16.641 31.8385 17.8327 29.6082L27.145 16.0886C27.145 16.0886 27.2472 15.9438 27.2216 15.8247H16.0962C16.0962 15.8247 15.9005 16.097 15.8409 16.1736V16.1822Z"
        fill="currentColor"
      />
    </svg>
  );
}
