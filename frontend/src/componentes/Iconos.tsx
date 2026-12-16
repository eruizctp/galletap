// Íconos de línea propios (sin emojis): heredan el color del texto.
type Props = { className?: string; style?: React.CSSProperties };

const base = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function IconoPelota({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <circle cx="12" cy="12" r="9" />
      <path d="m12 7 4 3-1.5 4.5h-5L8 10z" fill="currentColor" stroke="none" />
      <path d="M12 3v4M16 10l4.5-1.5M14.5 14.5 17 19M9.5 14.5 7 19M8 10 3.5 8.5" />
    </svg>
  );
}

export function IconoPizarra({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M12 4v16M3 12h3M18 12h3" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

export function IconoPersona({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </svg>
  );
}

export function IconoPin({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

export function IconoCampana({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 21h4" />
    </svg>
  );
}

export function IconoCompartir({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <path d="M12 3v12M7 8l5-5 5 5" />
      <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  );
}

export function IconoMas({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconoFlecha({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function IconoCheck({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}

export function IconoCamiseta({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <path d="M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0z" />
    </svg>
  );
}

export function IconoPaleta({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <ellipse cx="14.5" cy="9.5" rx="6" ry="7" transform="rotate(45 14.5 9.5)" />
      <path d="m10 14-6 6" strokeWidth="3" />
      <circle cx="12.5" cy="8.5" r=".8" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="7.5" r=".8" fill="currentColor" stroke="none" />
      <circle cx="16.5" cy="10.5" r=".8" fill="currentColor" stroke="none" />
      <circle cx="13.5" cy="11.5" r=".8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconoTenis({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <circle cx="12" cy="12" r="9" />
      <path d="M5.6 5.6a9 9 0 0 1 0 12.8M18.4 5.6a9 9 0 0 0 0 12.8" />
    </svg>
  );
}

export function IconoBasquet({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3v18M5.6 5.6c2.5 2.6 2.5 10.2 0 12.8M18.4 5.6c-2.5 2.6-2.5 10.2 0 12.8" />
    </svg>
  );
}

export function IconoVoley({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 12V3M12 12l7.8 4.5M12 12l-7.8 4.5M12 3c-4 2-6 6-5.5 10.5M19.8 16.5c-1-4.5-4.6-7.4-9-7.6M4.2 16.5c3.4 3 8 3.6 12 1.5" />
    </svg>
  );
}

export function IconoX({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function IconoCamara({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

export function IconoPuntos({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <circle cx="5" cy="12" r="1.2" fill="currentColor" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
      <circle cx="19" cy="12" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function IconoBandera({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
    </svg>
  );
}

export function IconoBloqueo({ className, style }: Props) {
  return (
    <svg {...base} className={className} style={style}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M6 6l12 12" />
    </svg>
  );
}
