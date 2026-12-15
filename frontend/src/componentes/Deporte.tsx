// Identidad visual de cada deporte: ícono y dibujo de su cancha (vista desde arriba).
// El color lo da la clase tema-<deporte> (ver index.css).
import type { Deporte } from "@/lib/tipos";
import { IconoBasquet, IconoPaleta, IconoPelota, IconoTenis, IconoVoley } from "@/componentes/Iconos";

type Props = { className?: string; style?: React.CSSProperties };

const ICONOS: Record<Deporte, (p: Props) => React.ReactElement> = {
  futbol: IconoPelota,
  padel: IconoPaleta,
  tenis: IconoTenis,
  basquetbol: IconoBasquet,
  voleibol: IconoVoley,
};

export function IconoDeporte({ deporte, ...p }: Props & { deporte: Deporte }) {
  const Icono = ICONOS[deporte] ?? IconoPelota;
  return <Icono {...p} />;
}

// Líneas de cada cancha en un lienzo de 200 × 100.
const LINEAS: Record<Deporte, React.ReactElement> = {
  futbol: (
    <>
      <rect x="4" y="4" width="192" height="92" rx="2" />
      <path d="M100 4v92" />
      <circle cx="100" cy="50" r="15" />
      <path d="M4 28h26v44H4M196 28h-26v44h26M4 40h10v20H4M196 40h-10v20h10" />
    </>
  ),
  padel: (
    <>
      <rect x="4" y="4" width="192" height="92" rx="2" />
      <path d="M100 2v96" strokeWidth="3" />
      <path d="M40 4v92M160 4v92M40 50h120" />
    </>
  ),
  tenis: (
    <>
      <rect x="4" y="4" width="192" height="92" rx="1" />
      <path d="M4 16h192M4 84h192" />
      <path d="M100 2v96" strokeWidth="3" />
      <path d="M52 16v68M148 16v68M52 50h96M4 50h4M196 50h-4" />
    </>
  ),
  basquetbol: (
    <>
      <rect x="4" y="4" width="192" height="92" rx="2" />
      <path d="M100 4v92" />
      <circle cx="100" cy="50" r="12" />
      <path d="M4 36h36v28H4M196 36h-36v28h36" />
      <path d="M4 12h14a38 38 0 0 1 0 76H4M196 12h-14a38 38 0 0 0 0 76h14" />
      <circle cx="12" cy="50" r="3" />
      <circle cx="188" cy="50" r="3" />
    </>
  ),
  voleibol: (
    <>
      <rect x="4" y="4" width="192" height="92" rx="1" />
      <path d="M100 2v96" strokeWidth="3" />
      <path d="M70 4v92M130 4v92" strokeDasharray="5 4" />
    </>
  ),
};

export function CanchaDeporte({ deporte, className, style }: Props & { deporte: Deporte }) {
  return (
    <svg
      viewBox="0 0 200 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
      style={style}
    >
      {LINEAS[deporte] ?? LINEAS.futbol}
    </svg>
  );
}
