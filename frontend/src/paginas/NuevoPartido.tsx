import { useState } from "react";
import { useNavigate } from "react-router";
import { supabase } from "@/lib/supabase/navegador";
import { DEPORTES, NIVELES, fotoPartido, mensajeError, tema } from "@/lib/textos";
import { useSesion } from "@/lib/useSesion";
import { buscarDireccion, obtenerUbicacion, type ResultadoDireccion } from "@/lib/ubicacion";
import type { Deporte, Nivel } from "@/lib/tipos";
import { MensajeError } from "@/componentes/Aviso";
import { despertarAvisos } from "@/lib/despertarAvisos";
import { IconoCamara, IconoCamiseta, IconoPin } from "@/componentes/Iconos";
import Radar from "@/componentes/Radar";
import { CanchaDeporte, IconoDeporte } from "@/componentes/Deporte";

function fechaLocal(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Control segmentado: una píldora verde se desliza hasta la opción elegida.
function Opciones<T extends string | number>({
  valor,
  opciones,
  onChange,
}: {
  valor: T;
  opciones: { v: T; t: string }[];
  onChange: (v: T) => void;
}) {
  const indice = Math.max(
    0,
    opciones.findIndex((o) => o.v === valor),
  );
  return (
    <div className="relative flex rounded-2xl border border-borde-control bg-fondo-2 p-1" role="radiogroup">
      <span
        aria-hidden
        className="absolute bottom-1 left-1 top-1 rounded-xl bg-verde shadow-[0_0_20px_-6px_var(--brillo)]"
        style={{
          width: `calc((100% - 0.5rem) / ${opciones.length})`,
          transform: `translateX(${indice * 100}%)`,
          transition: "transform 380ms var(--ease-rebote)",
        }}
      />
      {opciones.map((o) => (
        <button
          type="button"
          role="radio"
          aria-checked={valor === o.v}
          key={String(o.v)}
          onClick={() => onChange(o.v)}
          className={`relative flex-1 rounded-xl px-2 py-2.5 text-sm font-extrabold transition-colors duration-300 ${
            valor === o.v ? "text-sobre-verde" : "text-suave hover:text-texto"
          }`}
        >
          {o.t}
        </button>
      ))}
    </div>
  );
}

// Elegir cuántos faltan tocando camisetas.
function ElegirCupos({ valor, max, onChange }: { valor: 1 | 2 | 3; max: number; onChange: (v: 1 | 2 | 3) => void }) {
  return (
    <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-label="Cuántos te faltan">
      {([1, 2, 3] as const).map((n) => {
        const activo = n <= valor;
        return (
          <button
            type="button"
            role="radio"
            aria-checked={valor === n}
            key={n}
            disabled={n > max}
            onClick={() => onChange(n)}
            className={`flex flex-col items-center gap-1 rounded-3xl border-2 py-4 transition-all duration-300 active:scale-95 disabled:opacity-30 ${
              activo
                ? "border-verde bg-verde/10 text-verde shadow-[0_0_30px_-12px_var(--brillo)]"
                : "border-dashed border-borde-control text-suave"
            }`}
          >
            <IconoCamiseta
              className={`h-9 w-9 transition-transform duration-500 ${activo ? "scale-110" : "scale-90 opacity-60"}`}
              style={activo ? { transitionTimingFunction: "var(--ease-rebote)" } : undefined}
            />
            <span className="titulo text-3xl">{n}</span>
          </button>
        );
      })}
    </div>
  );
}

// Elegir deporte: cada opción con su ícono y su color.
function ElegirDeporte({ valor, onChange }: { valor: Deporte; onChange: (v: Deporte) => void }) {
  return (
    <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Deporte">
      {(Object.keys(DEPORTES) as Deporte[]).map((d) => {
        const activo = valor === d;
        return (
          <button
            type="button"
            role="radio"
            aria-checked={activo}
            aria-label={DEPORTES[d].nombre}
            key={d}
            onClick={() => onChange(d)}
            className={`${tema(d)} flex flex-col items-center gap-1.5 rounded-2xl border py-3 transition-all duration-300 active:scale-95 ${
              activo
                ? "border-verde bg-verde text-sobre-verde shadow-[0_0_24px_-6px_var(--brillo)]"
                : "border-borde-control bg-fondo-2 text-verde hover:border-verde"
            }`}
          >
            <IconoDeporte
              deporte={d}
              className={`h-7 w-7 transition-transform duration-500 ${activo ? "scale-110" : ""}`}
              style={{ transitionTimingFunction: "var(--ease-rebote)" }}
            />
            <span className={`text-[11px] font-extrabold ${activo ? "" : "text-suave"}`}>
              {d === "basquetbol" ? "Básquet" : DEPORTES[d].nombre}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Achica la foto antes de subirla (los celulares sacan fotos de varios MB).
async function achicarFoto(archivo: File, lado = 1400): Promise<Blob> {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  lienzo.getContext("2d")!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  return new Promise((ok, mal) =>
    lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo leer la foto"))), "image/jpeg", 0.82),
  );
}

// Formato que se elige al cambiar de deporte: fútbol 7 o el primero de la lista.
function formatoInicial(d: Deporte) {
  return d === "futbol" ? 7 : DEPORTES[d].formatos[0].n;
}

export default function NuevoPartido() {
  const navegar = useNavigate();
  const { uid } = useSesion();
  const [cancha, setCancha] = useState("");
  const [foto, setFoto] = useState<string | null>(null);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<ResultadoDireccion[]>([]);
  const [lugar, setLugar] = useState<ResultadoDireccion | null>(null);
  const [dia, setDia] = useState<"hoy" | "manana">("hoy");
  const [hora, setHora] = useState("21:00");
  const [deporte, setDeporte] = useState<Deporte>("futbol");
  const [formato, setFormato] = useState(7);
  const [nivel, setNivel] = useState<Nivel>("recreativo");
  const [cupos, setCupos] = useState<1 | 2 | 3>(1);
  const [notas, setNotas] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // No pueden faltar más jugadores de los que caben (el organizador juega).
  const maxCupos = Math.min(3, formato * 2 - 1);

  function cambiarFormato(f: number) {
    setFormato(f);
    setCupos((c) => Math.min(c, f * 2 - 1, 3) as 1 | 2 | 3);
  }

  function cambiarDeporte(d: Deporte) {
    setDeporte(d);
    cambiarFormato(formatoInicial(d));
  }

  async function subirFoto(archivo: File) {
    if (!uid) return;
    setError(null);
    setSubiendoFoto(true);
    try {
      const ruta = `${uid}/partidos/${Date.now()}.jpg`;
      const { error } = await supabase()
        .storage.from("fotos")
        .upload(ruta, await achicarFoto(archivo), { contentType: "image/jpeg" });
      if (error) throw error;
      setFoto(supabase().storage.from("fotos").getPublicUrl(ruta).data.publicUrl);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setSubiendoFoto(false);
    }
  }

  async function buscar() {
    setError(null);
    try {
      const r = await buscarDireccion(busqueda);
      setResultados(r);
      if (r.length === 0) setError("No encontramos esa dirección. Prueba con calle, número y comuna.");
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  async function aquiMismo() {
    setError(null);
    try {
      const p = await obtenerUbicacion();
      setLugar({ ...p, nombre: "Mi ubicación actual" });
      setResultados([]);
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  async function publicar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (cancha.trim().length < 2) return setError("Escribe el nombre de la cancha");
    if (!lugar) return setError("Indica dónde queda la cancha");
    const base = new Date();
    if (dia === "manana") base.setDate(base.getDate() + 1);
    const inicio = new Date(`${fechaLocal(base)}T${hora}`);
    if (inicio.getTime() <= Date.now()) return setError("Esa hora ya pasó");
    if (inicio.getTime() > Date.now() + 24 * 3_600_000)
      return setError("Solo partidos dentro de las próximas 24 horas");

    setEnviando(true);
    const { data, error } = await supabase().rpc("publicar_partido", {
      p_cancha: cancha.trim(),
      p_direccion: lugar.nombre,
      p_lat: lugar.lat,
      p_lng: lugar.lng,
      p_inicio: inicio.toISOString(),
      p_deporte: deporte,
      p_formato: formato,
      p_nivel: nivel,
      p_cupos: cupos,
      p_notas: notas.trim() || null,
      p_foto_url: foto,
    });
    setEnviando(false);
    if (error) return setError(mensajeError(error));
    despertarAvisos();
    navegar(`/partido/${data}`, { replace: true });
  }

  return (
    <form onSubmit={publicar} className={`space-y-7 ${tema(deporte)}`}>
      <header className="aparece relative">
        <CanchaDeporte
          key={deporte}
          deporte={deporte}
          className="pointer-events-none absolute -right-2 top-6 w-36 rotate-[-8deg] text-verde opacity-[0.14]"
        />
        <p className="sobretitulo relative">Nuevo partido · {DEPORTES[deporte].nombre}</p>
        <h1 className="titulo relative mt-1 text-5xl">
          Me faltan <span className="text-verde">{cupos}</span>
        </h1>
      </header>

      <div>
        <p className="etiqueta">Deporte</p>
        <ElegirDeporte valor={deporte} onChange={cambiarDeporte} />
      </div>

      {DEPORTES[deporte].formatos.length > 1 && (
        <div>
          <p className="etiqueta">Formato</p>
          <Opciones
            key={deporte}
            valor={formato}
            onChange={cambiarFormato}
            opciones={DEPORTES[deporte].formatos.map((f) => ({
              v: f.n,
              t: f.corto,
            }))}
          />
        </div>
      )}

      <div>
        <p className="etiqueta">¿Cuántos te faltan?</p>
        <ElegirCupos valor={cupos} max={maxCupos} onChange={setCupos} />
      </div>

      <div>
        <label className="etiqueta" htmlFor="cancha">
          Cancha
        </label>
        <input
          id="cancha"
          className="campo"
          placeholder="Ej: Complejo Los Robles, cancha 3"
          value={cancha}
          onChange={(e) => setCancha(e.target.value)}
          maxLength={80}
        />
      </div>

      <div>
        <p className="etiqueta">Foto de la cancha</p>
        <label className="relative block aspect-[16/9] cursor-pointer overflow-hidden rounded-3xl border border-verde/40">
          <img src={fotoPartido(deporte, foto)} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-0 bg-gradient-to-t from-fondo/90 to-transparent" />
          <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-verde px-4 py-2 text-sm font-extrabold text-sobre-verde">
            <IconoCamara className="h-5 w-5" />
            {subiendoFoto ? "Subiendo…" : foto ? "Cambiar foto" : "Subir foto"}
          </span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => e.target.files?.[0] && subirFoto(e.target.files[0])}
          />
        </label>
        <p className="mt-2 text-sm text-suave">
          {foto ? "Así verán tu partido los jugadores." : "Opcional. Si no subes una, mostramos esta portada."}
        </p>
      </div>

      <div className="space-y-2">
        <p className="etiqueta">¿Dónde queda?</p>
        {lugar ? (
          <div className="tarjeta aparece flex items-center justify-between gap-2 border-verde/40">
            <p className="flex items-center gap-2 text-sm">
              <IconoPin className="h-5 w-5 shrink-0 text-verde" />
              {lugar.nombre}
            </p>
            <button type="button" className="btn-chico text-verde" onClick={() => setLugar(null)}>
              Cambiar
            </button>
          </div>
        ) : (
          <>
            <div className="flex gap-2">
              <input
                className="campo"
                placeholder="Dirección y comuna"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    buscar();
                  }
                }}
              />
              <button type="button" className="btn-chico shrink-0 border border-borde-control px-4" onClick={buscar}>
                Buscar
              </button>
            </div>
            {resultados.map((r) => (
              <button
                type="button"
                key={`${r.lat},${r.lng}`}
                className="tarjeta tarjeta-viva aparece block w-full text-left text-sm"
                onClick={() => {
                  setLugar(r);
                  setResultados([]);
                }}
              >
                {r.nombre}
              </button>
            ))}
            <button type="button" className="btn-sec" onClick={aquiMismo}>
              <IconoPin className="h-5 w-5 text-verde" />
              Estoy en la cancha
            </button>
          </>
        )}
      </div>

      <div className="grid grid-cols-[1.3fr_1fr] gap-3">
        <div>
          <p className="etiqueta">Día</p>
          <Opciones
            valor={dia}
            onChange={setDia}
            opciones={[
              { v: "hoy", t: "Hoy" },
              { v: "manana", t: "Mañana" },
            ]}
          />
        </div>
        <div>
          <label className="etiqueta" htmlFor="hora">
            Hora
          </label>
          <input
            id="hora"
            type="time"
            className="campo titulo py-2 text-center text-2xl"
            value={hora}
            onChange={(e) => setHora(e.target.value)}
          />
        </div>
      </div>

      <div>
        <p className="etiqueta">Nivel</p>
        <Opciones
          valor={nivel}
          onChange={setNivel}
          opciones={Object.entries(NIVELES).map(([v, t]) => ({
            v: v as Nivel,
            t,
          }))}
        />
      </div>

      <div>
        <label className="etiqueta" htmlFor="notas">
          Notas (opcional)
        </label>
        <textarea
          id="notas"
          className="campo"
          rows={2}
          maxLength={300}
          placeholder="Ej: se paga $3.000 en la cancha"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
        />
      </div>

      <MensajeError texto={error} />
      <div className="tarjeta flex items-center gap-4">
        <Radar tam={84} />
        <p className="text-sm text-suave">
          Avisamos primero a <strong className="text-texto">5 km</strong>. Si nadie se apunta, a los 15 min ampliamos a{" "}
          <strong className="text-texto">10 km</strong> y a los 30 min a <strong className="text-texto">20 km</strong>.
        </p>
      </div>
      <button className="btn text-lg" disabled={enviando || subiendoFoto}>
        {enviando ? "Publicando…" : "Publicar y buscar jugadores"}
      </button>
    </form>
  );
}
