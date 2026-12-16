// Mazo de partidos para deslizar: a la derecha "me apunto", a la izquierda "paso".
// También se puede usar con los botones de abajo (y con el teclado).
import { useRef, useState } from "react";
import { Link } from "react-router";
import { NIVELES, estrellas, fotoPartido, horaPartido, nombreModalidad, tema } from "@/lib/textos";
import type { PartidoCercano } from "@/lib/tipos";
import { vibrar } from "@/lib/plataforma";
import { IconoDeporte } from "@/componentes/Deporte";
import { IconoCheck, IconoPin, IconoX } from "@/componentes/Iconos";

const UMBRAL = 110; // px que hay que arrastrar para decidir

interface Props {
  partidos: PartidoCercano[];
  ocupado: boolean;
  onApuntarme: (id: string) => void;
  onPasar: (id: string) => void;
}

export default function MazoPartidos({ partidos, ocupado, onApuntarme, onPasar }: Props) {
  const [dx, setDx] = useState(0);
  const [saliendo, setSaliendo] = useState<"der" | "izq" | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const arriba = partidos[0];
  const siguiente = partidos[1];

  function decidir(lado: "der" | "izq") {
    if (!arriba || saliendo || ocupado) return;
    vibrar(lado === "der" ? "exito" : "toque");
    setSaliendo(lado);
    // Espera a que la carta salga volando antes de avisar.
    setTimeout(() => {
      if (lado === "der") onApuntarme(arriba.id);
      else onPasar(arriba.id);
      setSaliendo(null);
      setDx(0);
    }, 280);
  }

  function soltar() {
    if (inicio.current == null) return;
    inicio.current = null;
    setArrastrando(false);
    if (dx > UMBRAL) decidir("der");
    else if (dx < -UMBRAL) decidir("izq");
    else setDx(0);
  }

  if (!arriba) return null;
  const x = saliendo === "der" ? 600 : saliendo === "izq" ? -600 : dx;
  const fuerza = Math.min(Math.abs(x) / UMBRAL, 1);

  return (
    <div className="space-y-4">
      <div
        className="relative h-[max(22rem,calc(100dvh-23rem))]"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") decidir("der");
          if (e.key === "ArrowLeft") decidir("izq");
        }}
      >
        {siguiente && (
          <Carta
            p={siguiente}
            className="pointer-events-none scale-[0.94] opacity-70"
            style={{ transform: `translateY(14px) scale(${0.94 + 0.06 * fuerza})`, transition: "transform 200ms" }}
          />
        )}
        <Carta
          key={arriba.id}
          p={arriba}
          className="touch-pan-y cursor-grab select-none active:cursor-grabbing"
          style={{
            transform: `translateX(${x}px) rotate(${x / 18}deg)`,
            transition: arrastrando ? "none" : "transform 280ms var(--ease-salida)",
          }}
          onPointerDown={(e) => {
            inicio.current = { x: e.clientX - dx, y: e.clientY };
            setArrastrando(true);
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (inicio.current) setDx(e.clientX - inicio.current.x);
          }}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          sello={x > 20 ? "si" : x < -20 ? "no" : null}
          fuerzaSello={fuerza}
        />
      </div>

      <div className="flex items-center justify-center gap-6">
        <button
          type="button"
          aria-label="Paso"
          onClick={() => decidir("izq")}
          className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-borde-control bg-fondo-2 text-suave transition-transform active:scale-90"
        >
          <IconoX className="h-7 w-7" />
        </button>
        <button
          type="button"
          aria-label="Me apunto"
          disabled={ocupado}
          onClick={() => decidir("der")}
          className={`${tema(arriba.deporte)} flex h-20 w-20 items-center justify-center rounded-full bg-verde text-sobre-verde shadow-[0_0_40px_-8px_var(--brillo)] transition-transform active:scale-90 disabled:opacity-50`}
        >
          <IconoCheck className="h-9 w-9" />
        </button>
      </div>
      <p className="text-center text-xs text-suave">Desliza a la derecha para apuntarte, a la izquierda para pasar.</p>
    </div>
  );
}

type PropsCarta = React.HTMLAttributes<HTMLElement> & {
  p: PartidoCercano;
  sello?: "si" | "no" | null;
  fuerzaSello?: number;
};

function Carta({ p, className = "", style, sello, fuerzaSello = 0, ...resto }: PropsCarta) {
  return (
    <article
      {...resto}
      tabIndex={0}
      aria-label={`${nombreModalidad(p.deporte, p.formato)} en ${p.cancha}`}
      className={`${tema(p.deporte)} absolute inset-0 overflow-hidden rounded-[2rem] border border-verde/40 bg-tarjeta shadow-[0_30px_60px_-30px_var(--brillo)] ${className}`}
      style={style}
    >
      <img
        src={fotoPartido(p.deporte, p.foto_url)}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
      />
      {/* Degradado para que el texto se lea sobre la foto */}
      <div className="absolute inset-0 bg-gradient-to-t from-fondo via-fondo/70 to-transparent" />

      <div className="absolute left-4 right-4 top-4 flex items-start justify-between">
        <span className="flex items-center gap-1.5 rounded-full bg-verde px-3 py-1.5 text-sm font-extrabold text-sobre-verde">
          <IconoDeporte deporte={p.deporte} className="h-4 w-4" />
          {nombreModalidad(p.deporte, p.formato)}
        </span>
        <span className="insignia-faltan">
          Falta{p.cupos_libres > 1 ? "n" : ""} {p.cupos_libres}
        </span>
      </div>

      {sello && (
        <span
          className={`titulo absolute top-24 rounded-xl border-4 px-3 py-1 text-4xl ${
            sello === "si"
              ? "left-6 -rotate-12 border-verde text-verde"
              : "right-6 rotate-12 border-peligro text-peligro"
          }`}
          style={{ opacity: fuerzaSello }}
        >
          {sello === "si" ? "Me apunto" : "Paso"}
        </span>
      )}

      <div className="absolute inset-x-0 bottom-0 space-y-3 p-5">
        <div>
          <p className="titulo text-5xl leading-none text-verde">{horaPartido(p.inicio)}</p>
          <h3 className="titulo mt-1 text-3xl leading-tight">{p.cancha}</h3>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="chip text-texto">
            <IconoPin className="h-3.5 w-3.5 text-verde" />a {p.distancia_km} km
          </span>
          <span className="chip">{NIVELES[p.nivel]}</span>
          <span className="chip">
            {p.organizador_nombre} · {estrellas(p.organizador_calificacion)}
          </span>
        </div>
        {p.notas && <p className="line-clamp-2 text-sm text-suave">{p.notas}</p>}
        <Link
          to={`/partido/${p.id}`}
          className="inline-block text-sm font-bold text-verde underline-offset-4 hover:underline"
          onPointerDown={(e) => e.stopPropagation()}
        >
          Ver detalle
        </Link>
      </div>
    </article>
  );
}
