/** SF-Symbols-shaped line icons. 24px tab icons, 1.9 stroke — Apple's weight. */

type P = { className?: string; size?: number };

const s = (size = 24) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none",
  stroke: "currentColor", strokeWidth: 1.9,
  strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
});

export const IconHome = ({ className, size }: P) => (
  <svg {...s(size)} className={className}><path d="M3.5 10.5 12 3.8l8.5 6.7" /><path d="M5.6 9.2V19a1.2 1.2 0 0 0 1.2 1.2h10.4A1.2 1.2 0 0 0 18.4 19V9.2" /></svg>
);
export const IconPlan = ({ className, size }: P) => (
  <svg {...s(size)} className={className}><rect x="3.4" y="4.8" width="17.2" height="15.4" rx="3" /><path d="M3.4 9.6h17.2M8.2 3.4v3M15.8 3.4v3" /><path d="M7.6 13.6h3.2M7.6 16.8h6.6" /></svg>
);
export const IconStays = ({ className, size }: P) => (
  <svg {...s(size)} className={className}><path d="M3.2 19.4V8.2l8.8-4.8 8.8 4.8v11.2" /><path d="M3.2 19.4h17.6" /><path d="M9.4 19.4v-5.2h5.2v5.2" /></svg>
);
export const IconCrew = ({ className, size }: P) => (
  <svg {...s(size)} className={className}><path d="M4 20.2c0-3.2 2.5-5.2 5.6-5.2s5.6 2 5.6 5.2" /><circle cx="9.6" cy="8.2" r="3.4" /><path d="M16.2 14.6c2.2.5 3.8 2.3 3.8 5" /><path d="M15.2 5.2a3.2 3.2 0 0 1 0 6.2" /></svg>
);
export const IconMoney = ({ className, size }: P) => (
  <svg {...s(size)} className={className}><path d="M12 3.4v17.2" /><path d="M16.2 7.1c-.7-1.3-2.3-2-4.2-2-2.4 0-4 1.2-4 3s1.5 2.5 4 3.1c2.6.6 4.3 1.3 4.3 3.3s-1.8 3.2-4.3 3.2c-2.1 0-3.8-.8-4.4-2.3" /></svg>
);

export const Chevron = ({ className, size = 15 }: P) => (
  <svg width={size * 0.55} height={size} viewBox="0 0 7 13" fill="none" className={className}
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 1.2 5.6 6.5 1 11.8" />
  </svg>
);

export const IconCopy = ({ className, size = 17 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="8.6" y="8.6" width="11.4" height="11.4" rx="2.6" />
    <path d="M15.4 5.4A2.4 2.4 0 0 0 13 3H6.4A3.4 3.4 0 0 0 3 6.4V13a2.4 2.4 0 0 0 2.4 2.4" />
  </svg>
);

export const IconDirections = ({ className, size = 17 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}
    stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2.6 21.4 12 12 21.4 2.6 12 12 2.6Z" />
    <path d="M9.4 14v-2.3a1.8 1.8 0 0 1 1.8-1.8h4" />
    <path d="M13.4 7.9 15.6 9.9l-2.2 2" />
  </svg>
);

export const IconPhone = ({ className, size = 17 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6.3 3.6h2.5l1.6 4-2 1.4a11.6 11.6 0 0 0 5.6 5.6l1.4-2 4 1.6v2.5a2 2 0 0 1-2.2 2C10.6 18.1 5.9 13.4 4.3 5.8a2 2 0 0 1 2-2.2Z" />
  </svg>
);

export const IconMessage = ({ className, size = 17 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.4 11.4c0 4-3.8 7.2-8.4 7.2a9.9 9.9 0 0 1-2.6-.3l-4.4 1.6 1.4-3.5a6.8 6.8 0 0 1-2.2-5c0-4 3.8-7.2 8.4-7.2s7.8 3.2 7.8 7.2Z" />
  </svg>
);

export const IconCheck = ({ className, size = 17 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}
    stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.6 12.8 9.4 17.6 19.4 6.6" />
  </svg>
);

export const IconPlus = ({ className, size = 17 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}
    stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconPlane = ({ className, size = 17 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.3 3.4a1.6 1.6 0 0 1 3.1 0l.8 6.2 6.6 3.3v2l-6.9-1.6-.8 4 2.3 1.7v1.4l-3.5-.9-3.5.9v-1.4L10.7 17l-.8-4L3 14.6v-2l6.6-3.3.7-5.9Z" />
  </svg>
);

export const IconCar = ({ className, size = 17 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.4 15.4v-2.2l1.8-4.4A2 2 0 0 1 7 7.6h10a2 2 0 0 1 1.8 1.2l1.8 4.4v2.2" />
    <path d="M3.4 13.2h17.2" />
    <path d="M4.6 15.4v2h2.6v-2M16.8 15.4v2h2.6v-2" />
    <circle cx="7.4" cy="15.4" r=".9" fill="currentColor" stroke="none" />
    <circle cx="16.6" cy="15.4" r=".9" fill="currentColor" stroke="none" />
  </svg>
);

export const IconExternal = ({ className, size = 15 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}
    stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M13.4 4.6h6v6M19.4 4.6 10.6 13.4" />
    <path d="M18.2 14.6v3.8a2 2 0 0 1-2 2H5.6a2 2 0 0 1-2-2V7.8a2 2 0 0 1 2-2h3.8" />
  </svg>
);

export const IconReceipt = ({ className, size = 17 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5.6 3.4h12.8v17.2l-2.1-1.4-2.1 1.4-2.2-1.4-2.1 1.4-2.2-1.4-2.1 1.4V3.4Z" />
    <path d="M8.6 8.2h6.8M8.6 12h6.8" />
  </svg>
);
