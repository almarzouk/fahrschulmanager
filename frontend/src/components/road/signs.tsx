import type { SVGProps } from "react";

/** Danger sign: white triangle with a red rim. Used only where something needs attention. */
export function WarnSign({ children = "!", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 48 43" aria-hidden {...props}>
      <path d="M24 0q2.6 0 4 2.4l19.3 33.2q1.4 2.4 0 4.9T43.3 43H4.700Q2.1 43 .7 40.500t0-4.900L20 2.400Q21.4 0 24 0Z" className="fill-destructive" />
      <path d="M24 8.4 40.2 36.600H7.800Z" fill="#fff" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      {children === "!" ? <path d="M22.3 17.500h3.400l-.7 10.500h-2ZM24 30.200a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" fill="#1b1f24" /> : children}
    </svg>
  );
}

export const TYPE_ORDER = ["practice", "overland", "highway", "exam_prep", "night"] as const;
export type LessonCode = (typeof TYPE_ORDER)[number];
export const typeColor = (code: string | undefined) => `var(--t-${TYPE_ORDER.includes(code as LessonCode) ? code : "practice"})`;

/** Small roadside sign for a lesson type: city, rural road, motorway, night, exam. */
export function TypeSign({ code, className }: { code: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      {code === "highway" ? (
        <>
          <rect width="24" height="24" rx="4" fill="var(--t-highway)" />
          <path d="M8.6 19 10.3 5M15.4 19 13.7 5M5 9.500h14M7 9.5 6 12M17 9.500l1 2.5" stroke="#fff" strokeWidth="1.9" fill="none" />
        </>
      ) : code === "overland" ? (
        <>
          <rect width="24" height="24" rx="4" fill="var(--t-overland)" />
          <path d="M4 18c4 0 3-6 8-6s4-6 8-6" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </>
      ) : code === "night" ? (
        <>
          <rect width="24" height="24" rx="4" fill="var(--t-night)" />
          <path d="M14.5 5a7.2 7.2 0 1 0 4.7 9.800A6.2 6.2 0 0 1 14.5 5Z" fill="#fff" />
        </>
      ) : code === "exam_prep" ? (
        <>
          <rect width="24" height="24" rx="4" fill="var(--t-exam_prep)" />
          <path d="m6 12.6 4 4L18 8" stroke="#fff" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <rect width="24" height="24" rx="4" fill="var(--sign)" />
          <path d="M4 18.500V12h4V7h5v4.500h3V9h4v9.5" stroke="#1b1f24" strokeWidth="1.9" fill="none" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
