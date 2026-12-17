import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { supabase } from "@/lib/supabase/navegador";
import { useSesion } from "@/lib/useSesion";
import { DEPORTES, POSICIONES, estrellas, mensajeError, normalizarCelular, tema } from "@/lib/textos";
import { obtenerUbicacion } from "@/lib/ubicacion";
import type { Deporte, Posicion } from "@/lib/tipos";
import Avatar from "@/componentes/Avatar";
import { Cargando, MensajeError } from "@/componentes/Aviso";
import { IconoCheck, IconoPin } from "@/componentes/Iconos";
import { IconoDeporte } from "@/componentes/Deporte";
import MiCuenta from "@/componentes/MiCuenta";

export default function PaginaPerfil() {
  const navegar = useNavigate();
  const { cargando, uid, perfil } = useSesion();
  const [nombre, setNombre] = useState("");
  const [deportes, setDeportes] = useState<Deporte[]>(["futbol"]);
  const [posicion, setPosicion] = useState<Posicion>("cualquiera");
  const [distancia, setDistancia] = useState(10);
  const [punto, setPunto] = useState<{ lat: number; lng: number } | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [celular, setCelular] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    if (!perfil) return;
    setNombre(perfil.nombre);
    setDeportes(perfil.deportes?.length ? perfil.deportes : ["futbol"]);
    setPosicion(perfil.posicion);
    setDistancia(perfil.distancia_max_km);
    setFoto(perfil.foto_url);
    if (perfil.lat != null && perfil.lng != null) setPunto({ lat: perfil.lat, lng: perfil.lng });
  }, [perfil]);

  // Celular guardado (tabla aparte, solo la ve su dueño). Si es nuevo, se
  // proponen el nombre y la foto de su cuenta de Google.
  useEffect(() => {
    if (!uid) return;
    const cliente = supabase();
    cliente
      .from("celulares")
      .select("celular")
      .eq("id", uid)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setCelular(data.celular.replace(/^\+56/, ""));
      });
    if (perfil) return;
    cliente.auth.getUser().then(({ data }) => {
      const meta = data.user?.user_metadata ?? {};
      const nombreGoogle = (meta.full_name ?? meta.name ?? "") as string;
      if (nombreGoogle) setNombre((n) => n || nombreGoogle.slice(0, 60));
      if (meta.avatar_url) setFoto((f) => f ?? (meta.avatar_url as string));
    });
  }, [uid, perfil]);

  if (cargando) return <Cargando />;
  if (!uid) return null;

  async function subirFoto(archivo: File) {
    setError(null);
    const ruta = `${uid}/foto`;
    const { error } = await supabase().storage.from("fotos").upload(ruta, archivo, {
      upsert: true,
      contentType: archivo.type,
    });
    if (error) {
      setError(mensajeError(error));
      return;
    }
    const { data } = supabase().storage.from("fotos").getPublicUrl(ruta);
    setFoto(`${data.publicUrl}?v=${Date.now()}`);
  }

  function alternarDeporte(d: Deporte) {
    setDeportes((actual) => (actual.includes(d) ? actual.filter((x) => x !== d) : [...actual, d]));
  }

  async function usarUbicacion() {
    setError(null);
    try {
      setPunto(await obtenerUbicacion());
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGuardado(false);
    if (nombre.trim().length < 2) {
      setError("Escribe tu nombre");
      return;
    }
    const telefono = normalizarCelular(celular);
    if (!telefono) {
      setError("Escribe tu celular chileno, por ejemplo 9 1234 5678");
      return;
    }
    if (deportes.length === 0) {
      setError("Elige al menos un deporte");
      return;
    }
    setGuardando(true);
    const { error } = await supabase()
      .from("perfiles")
      .upsert({
        id: uid,
        nombre: nombre.trim(),
        deportes,
        posicion,
        distancia_max_km: distancia,
        foto_url: foto,
        lat: punto?.lat ?? null,
        lng: punto?.lng ?? null,
      });
    const { error: errorCelular } = error
      ? { error: null }
      : await supabase()
          .from("celulares")
          .upsert({ id: uid, celular: telefono, actualizado_en: new Date().toISOString() });
    setGuardando(false);
    if (error || errorCelular) {
      setError(mensajeError(error ?? errorCelular));
      return;
    }
    if (!perfil) navegar("/partidos", { replace: true });
    else setGuardado(true);
  }

  const bloqueado = perfil?.bloqueado_hasta && new Date(perfil.bloqueado_hasta) > new Date();

  const formulario = (
    <form onSubmit={guardar} className="space-y-7">
      <header className="aparece">
        <p className="sobretitulo">{perfil ? "Tu ficha" : "Último paso"}</p>
        <h1 className="titulo mt-1 text-5xl">
          {perfil ? (
            <>
              Mi <span className="text-verde">perfil</span>
            </>
          ) : (
            <>
              Crea tu <span className="text-verde">ficha</span>
            </>
          )}
        </h1>
      </header>

      {perfil && (
        <div className="escalonado grid grid-cols-2 gap-3">
          <div className="tarjeta text-center">
            <p className="titulo text-4xl text-estrella">{estrellas(perfil.calificacion_promedio)}</p>
            <p className="mt-1 text-xs text-suave">{perfil.calificaciones_total} calificaciones</p>
          </div>
          <div className="tarjeta text-center">
            <p className={`titulo text-4xl ${perfil.faltas > 0 ? "text-peligro" : "text-verde"}`}>{perfil.faltas}</p>
            <p className="mt-1 text-xs text-suave">faltas (últimos 90 días)</p>
          </div>
        </div>
      )}
      {bloqueado && (
        <p className="rounded-xl bg-alerta-fondo px-4 py-3 text-sm text-alerta-texto">
          Tu cuenta está bloqueada hasta el {new Date(perfil!.bloqueado_hasta!).toLocaleDateString("es-CL")} por faltar
          a 2 partidos.
        </p>
      )}

      <div className="flex items-center gap-4">
        <div className="rounded-full bg-gradient-to-br from-verde to-caramelo p-[3px] shadow-[0_0_30px_-8px_var(--brillo)]">
          <div className="rounded-full bg-fondo p-[3px]">
            <Avatar nombre={nombre || "?"} foto={foto} tam={80} />
          </div>
        </div>
        <label className="btn-chico cursor-pointer border border-borde-control hover:border-verde">
          {foto ? "Cambiar foto" : "Subir foto"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && subirFoto(e.target.files[0])}
          />
        </label>
      </div>

      <div>
        <label className="etiqueta" htmlFor="nombre">
          Nombre o apodo
        </label>
        <input
          id="nombre"
          className="campo"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={60}
        />
      </div>

      <div>
        <label className="etiqueta" htmlFor="celular">
          Celular para WhatsApp
        </label>
        <div className="flex items-stretch gap-2">
          <span className="titulo flex items-center rounded-2xl border border-borde-control bg-fondo-2 px-4 text-2xl text-suave">
            +56
          </span>
          <input
            id="celular"
            className="campo text-lg font-bold tracking-wider"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="9 1234 5678"
            value={celular}
            onChange={(e) => setCelular(e.target.value)}
          />
        </div>
        <p className="mt-2 text-sm text-suave">
          Solo lo ven el organizador y los jugadores confirmados de tus partidos.
        </p>
      </div>

      <div>
        <p className="etiqueta">¿Qué juegas?</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Deportes que juegas">
          {(Object.keys(DEPORTES) as Deporte[]).map((d) => {
            const activo = deportes.includes(d);
            return (
              <button
                type="button"
                aria-pressed={activo}
                key={d}
                onClick={() => alternarDeporte(d)}
                className={`${tema(d)} flex items-center gap-1.5 rounded-2xl border px-4 py-2.5 text-sm font-extrabold transition-all duration-300 active:scale-95 ${
                  activo
                    ? "border-verde bg-verde text-sobre-verde shadow-[0_0_20px_-6px_var(--brillo)]"
                    : "border-borde-control bg-fondo-2 text-suave hover:text-texto"
                }`}
              >
                {activo ? (
                  <IconoCheck className="h-4 w-4" />
                ) : (
                  <IconoDeporte deporte={d} className="h-4 w-4 text-verde" />
                )}
                {DEPORTES[d].nombre}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-sm text-suave">Solo te avisamos de partidos de estos deportes.</p>
      </div>

      {deportes.includes("futbol") && (
        <div>
          <label className="etiqueta" htmlFor="posicion">
            Posición en fútbol
          </label>
          <select
            id="posicion"
            className="campo"
            value={posicion}
            onChange={(e) => setPosicion(e.target.value as Posicion)}
          >
            {Object.entries(POSICIONES).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="etiqueta" htmlFor="distancia">
          Hasta dónde voy a jugar
        </label>
        <p className="titulo mb-2 text-4xl">
          <span key={distancia} className="rebota inline-block text-verde">
            {distancia}
          </span>{" "}
          km
        </p>
        <input
          id="distancia"
          type="range"
          min={1}
          max={20}
          value={distancia}
          onChange={(e) => setDistancia(Number(e.target.value))}
          className="w-full accent-verde"
        />
      </div>

      <div>
        <p className="etiqueta">Mi zona</p>
        <button type="button" className="btn-sec" onClick={usarUbicacion}>
          <IconoPin className="h-5 w-5 text-verde" />
          {punto ? "Ubicación guardada · actualizar" : "Usar mi ubicación"}
        </button>
        <p className="mt-2 text-sm text-suave">
          Se usa para avisarte de partidos cerca cuando no compartes tu ubicación en el momento.
        </p>
      </div>

      <MensajeError texto={error} />
      {guardado && (
        <p className="aparece flex items-center gap-2 text-sm font-bold text-verde" role="status">
          <IconoCheck className="h-5 w-5" /> Guardado
        </p>
      )}
      <button className="btn" disabled={guardando}>
        {guardando ? "Guardando…" : perfil ? "Guardar" : "Listo, quiero jugar"}
      </button>
    </form>
  );

  return (
    <div className="space-y-7">
      {formulario}
      {perfil ? (
        <MiCuenta uid={uid} />
      ) : (
        <p className="text-xs text-suave">
          Al crear tu ficha aceptas los{" "}
          <Link to="/terminos" className="underline">
            términos de uso
          </Link>{" "}
          y la{" "}
          <Link to="/privacidad" className="underline">
            política de privacidad
          </Link>
          .
        </p>
      )}
    </div>
  );
}
