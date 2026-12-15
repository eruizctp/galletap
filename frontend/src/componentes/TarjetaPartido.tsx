import { Link } from "react-router";
import { NIVELES, fotoPartido, horaPartido, nombreModalidad, tema } from "@/lib/textos";
import type { Deporte, Nivel } from "@/lib/tipos";
import { IconoPin } from "@/componentes/Iconos";
import { IconoDeporte } from "@/componentes/Deporte";

interface Props {
  id: string;
  cancha: string;
  inicio: string;
  deporte: Deporte;
  formato: number;
  nivel: Nivel;
  foto_url?: string | null;
  faltan?: number;
  distanciaKm?: number;
  pie?: React.ReactNode;
}

// "hoy 21:00" → { dia: "hoy", hora: "21:00" }
function separarHora(iso: string) {
  const partes = horaPartido(iso).split(" ");
  const hora = partes.pop() ?? "";
  return { dia: partes.join(" "), hora };
}

export default function TarjetaPartido({
  id,
  cancha,
  inicio,
  deporte,
  formato,
  nivel,
  foto_url,
  faltan,
  distanciaKm,
  pie,
}: Props) {
  const { dia, hora } = separarHora(inicio);
  return (
    <article className={`tarjeta tarjeta-viva space-y-4 overflow-hidden ${tema(deporte)}`}>
      {/* Foto de la cancha a la derecha, fundida con la tarjeta */}
      <img
        src={fotoPartido(deporte, foto_url)}
        alt=""
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 object-cover opacity-40 [mask-image:linear-gradient(to_left,black,transparent)]"
      />
      {/* Franja de color a la izquierda: color del deporte si busca gente */}
      <span
        aria-hidden
        className={`absolute inset-y-0 left-0 w-1 ${faltan ? "bg-verde shadow-[0_0_16px_var(--brillo)]" : "bg-borde-control"}`}
      />
      <Link to={`/partido/${id}`} className="flex items-stretch gap-4">
        <div className="relative flex w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-2xl border border-verde/30 bg-fondo-2 py-2">
          <IconoDeporte deporte={deporte} className="mb-0.5 h-5 w-5 text-verde" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-suave">{dia}</span>
          <span className="titulo text-3xl">{hora}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="titulo relative truncate text-2xl">{cancha}</p>
            {faltan != null && faltan > 0 && (
              <span className="insignia-faltan">
                Falta{faltan > 1 ? "n" : ""} {faltan}
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="chip chip-deporte">{nombreModalidad(deporte, formato)}</span>
            <span className="chip">{NIVELES[nivel]}</span>
            {distanciaKm != null && (
              <span className="chip text-texto">
                <IconoPin className="h-3.5 w-3.5 text-verde" />a {distanciaKm} km
              </span>
            )}
          </div>
        </div>
      </Link>
      {pie}
    </article>
  );
}
