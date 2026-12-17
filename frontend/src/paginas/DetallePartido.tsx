import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { supabase } from "@/lib/supabase/navegador";
import { useSesion } from "@/lib/useSesion";
import {
  ESTADOS,
  NIVELES,
  POSICIONES,
  enlaceWhatsapp,
  estrellas,
  horaPartido,
  mensajeError,
  fotoPartido,
  nombreModalidad,
  tema,
} from "@/lib/textos";
import { obtenerUbicacion } from "@/lib/ubicacion";
import { despertarAvisos } from "@/lib/despertarAvisos";
import type { Contacto, Partido, Perfil, Postulacion } from "@/lib/tipos";
import Avatar from "@/componentes/Avatar";
import Estrellas from "@/componentes/Estrellas";
import { Cargando, Confeti, MensajeError } from "@/componentes/Aviso";
import Cupos from "@/componentes/Cupos";
import Radar from "@/componentes/Radar";
import { IconoCompartir, IconoPin } from "@/componentes/Iconos";
import { IconoDeporte } from "@/componentes/Deporte";
import OpcionesPersona from "@/componentes/OpcionesPersona";

type PartidoConOrganizador = Partido & {
  organizador: Perfil;
  cupos_libres: number;
};
type PostulacionConJugador = Postulacion & { jugador: Perfil };

function radioActual(creado: string, ahora: number) {
  const min = (ahora - new Date(creado).getTime()) / 60_000;
  return min < 15 ? 5 : min < 30 ? 10 : 20;
}

export default function DetallePartido() {
  const { id } = useParams() as { id: string };
  const navegar = useNavigate();
  const { cargando, uid } = useSesion();
  const [partido, setPartido] = useState<PartidoConOrganizador | null>(null);
  const [postulaciones, setPostulaciones] = useState<PostulacionConJugador[]>([]);
  const [contactos, setContactos] = useState<Contacto[]>([]);
  const [misNotas, setMisNotas] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [noExiste, setNoExiste] = useState(false);
  const [ahora, setAhora] = useState(0);

  const cargar = useCallback(async () => {
    if (!uid) return;
    const { data } = await supabase()
      .from("partidos")
      .select("*, cupos_libres, organizador:perfiles(*)")
      .eq("id", id)
      .maybeSingle();
    if (!data) {
      setNoExiste(true);
      return;
    }
    setAhora(Date.now());
    setPartido(data as PartidoConOrganizador);
    const [pos, con, cal] = await Promise.all([
      supabase().from("postulaciones").select("*, jugador:perfiles(*)").eq("partido_id", id).order("creado_en"),
      supabase().rpc("contactos_partido", { p_partido: id }),
      supabase().from("calificaciones").select("calificado_id, puntaje").eq("partido_id", id).eq("autor_id", uid),
    ]);
    setPostulaciones((pos.data ?? []) as PostulacionConJugador[]);
    setContactos(con.error ? [] : (con.data as Contacto[]));
    setMisNotas(Object.fromEntries((cal.data ?? []).map((c) => [c.calificado_id, c.puntaje])));
  }, [id, uid]);

  useEffect(() => {
    cargar();
    const t = setInterval(cargar, 30_000);
    return () => clearInterval(t);
  }, [cargar]);

  async function accion(fn: string, args: Record<string, unknown>) {
    setError(null);
    const { error } = await supabase().rpc(fn, args);
    if (error) setError(mensajeError(error));
    else despertarAvisos();
    await cargar();
  }

  async function apuntarme() {
    try {
      const p = await obtenerUbicacion();
      await accion("postular", { p_partido: id, p_lat: p.lat, p_lng: p.lng });
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  async function compartir() {
    const texto = `Nos falta${partido!.cupos > 1 ? "n" : ""} ${partido!.cupos} para ${nombreModalidad(partido!.deporte, partido!.formato).toLowerCase()} ${horaPartido(partido!.inicio)} en ${partido!.cancha}. Apúntate en Galletapp:`;
    const url = window.location.href;
    if (navigator.share) await navigator.share({ text: texto, url }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`);
  }

  if (noExiste) return <p className="titulo py-16 text-center text-3xl text-suave">Este partido no existe</p>;
  if (cargando || !partido) return <Cargando />;

  const soyOrganizador = partido.organizador_id === uid;
  const mia = postulaciones.find((p) => p.jugador_id === uid);
  const yaEmpezo = new Date(partido.inicio).getTime() <= ahora;
  const aceptados = postulaciones.filter((p) => p.estado === "aceptado");
  const pendientes = postulaciones.filter((p) => p.estado === "pendiente");
  const libres = partido.cupos_libres;
  const participo = soyOrganizador || mia?.estado === "aceptado";
  const puedeCalificar = participo && yaEmpezo && ahora - new Date(partido.inicio).getTime() < 3 * 86_400_000;

  return (
    <div className={`space-y-6 ${tema(partido.deporte)}`}>
      {/* Portada del partido: foto de la cancha (o la de su deporte) */}
      <div className="aparece relative -mx-4 -mt-6 aspect-[4/3] overflow-hidden rounded-b-[2rem] border-b border-verde/40 shadow-[0_20px_60px_-30px_var(--brillo)]">
        <img
          src={fotoPartido(partido.deporte, partido.foto_url)}
          alt={`Cancha de ${partido.cancha}`}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-fondo via-fondo/40 to-transparent" />
        <div className="absolute bottom-4 left-4 flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-verde text-sobre-verde shadow-[0_0_30px_-6px_var(--brillo)]">
            <IconoDeporte deporte={partido.deporte} className="h-8 w-8" />
          </span>
          <div>
            <p className="titulo text-3xl text-verde">{nombreModalidad(partido.deporte, partido.formato)}</p>
            <p className="text-sm font-semibold text-texto">
              {horaPartido(partido.inicio)} · {NIVELES[partido.nivel]}
            </p>
          </div>
        </div>
      </div>

      <header className="aparece">
        <h1 className="titulo mt-2 text-5xl">{partido.cancha}</h1>
        {partido.direccion && (
          <a
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-verde underline-offset-4 hover:underline"
            href={`https://www.google.com/maps/search/?api=1&query=${partido.lat},${partido.lng}`}
            target="_blank"
            rel="noreferrer"
          >
            <IconoPin className="h-4 w-4" />
            {partido.direccion}
          </a>
        )}
        {partido.notas && (
          <p className="mt-4 rounded-2xl border-l-4 border-caramelo bg-caramelo/10 px-4 py-3 text-sm">
            {partido.notas}
          </p>
        )}
      </header>

      <div className="tarjeta aparece flex items-center gap-3" style={{ "--retraso": "80ms" } as React.CSSProperties}>
        <Avatar nombre={partido.organizador.nombre} foto={partido.organizador.foto_url} />
        <div className="flex-1">
          <p className="font-semibold">{partido.organizador.nombre}</p>
          <p className="text-sm text-suave">Organiza · {estrellas(partido.organizador.calificacion_promedio)}</p>
        </div>
        {!soyOrganizador && (
          <OpcionesPersona
            usuario={partido.organizador_id}
            nombre={partido.organizador.nombre}
            partido={id}
            onListo={() => navegar("/partidos", { replace: true })}
          />
        )}
      </div>

      <div
        className="tarjeta aparece space-y-5 overflow-hidden py-6 text-center"
        style={{ "--retraso": "160ms" } as React.CSSProperties}
      >
        {partido.estado === "cancelado" ? (
          <p className="titulo text-3xl text-peligro">Partido cancelado</p>
        ) : libres > 0 ? (
          <>
            {soyOrganizador && !yaEmpezo && <Radar km={radioActual(partido.creado_en, ahora)} tam={190} />}
            <p className="titulo text-4xl">
              Falta{libres > 1 ? "n" : ""} <span className="text-verde">{libres}</span>
              <span className="text-suave"> de {partido.cupos}</span>
            </p>
            <Cupos total={partido.cupos} ocupados={partido.cupos - libres} tam="lg" />
            {soyOrganizador && !yaEmpezo && (
              <p className="text-sm text-suave">
                Buscando jugadores a <strong className="text-verde">{radioActual(partido.creado_en, ahora)} km</strong>{" "}
                de la cancha
              </p>
            )}
          </>
        ) : (
          <div className="relative py-2">
            <Confeti />
            <p className="titulo rebota text-4xl text-verde">¡Equipo completo!</p>
            <div className="mt-4">
              <Cupos total={partido.cupos} ocupados={partido.cupos} tam="lg" />
            </div>
          </div>
        )}
      </div>

      <MensajeError texto={error} />

      {/* Vista del jugador */}
      {!soyOrganizador && partido.estado !== "cancelado" && (
        <div className="space-y-2">
          {mia && mia.estado !== "retirado" ? (
            <>
              <p className={`text-center font-semibold ${mia.estado === "aceptado" ? "text-verde" : "text-suave"}`}>
                {ESTADOS[mia.estado]}
              </p>
              {!yaEmpezo && (mia.estado === "pendiente" || mia.estado === "aceptado") && (
                <button className="btn-sec" onClick={() => accion("retirarse", { p_partido: id })}>
                  {mia.estado === "aceptado" ? "No puedo ir (avisar)" : "Retirar postulación"}
                </button>
              )}
            </>
          ) : (
            !yaEmpezo &&
            libres > 0 && (
              <button className="btn text-lg" onClick={apuntarme}>
                Me apunto
              </button>
            )
          )}
        </div>
      )}

      {/* Vista del organizador: postulaciones por responder */}
      {soyOrganizador && !yaEmpezo && partido.estado !== "cancelado" && (
        <>
          <button className="btn-sec" onClick={compartir}>
            <IconoCompartir className="h-5 w-5 text-verde" />
            Compartir en WhatsApp
          </button>
          <section className="space-y-3">
            <h2 className="sobretitulo">Quieren jugar ({pendientes.length})</h2>
            {pendientes.length === 0 && (
              <p className="text-sm text-suave">Aún nadie. Te avisaremos cuando alguien se apunte.</p>
            )}
            {pendientes.map((p) => (
              <div key={p.id} className="tarjeta aparece space-y-3 border-caramelo/40">
                <div className="flex items-center justify-between gap-2">
                  <FilaJugador futbol={partido.deporte === "futbol"} jugador={p.jugador} />
                  <OpcionesPersona usuario={p.jugador_id} nombre={p.jugador.nombre} partido={id} onListo={cargar} />
                </div>
                <div className="flex gap-2">
                  <button
                    className="btn-chico flex-1 bg-verde text-sobre-verde"
                    disabled={libres <= 0}
                    onClick={() =>
                      accion("responder_postulacion", {
                        p_postulacion: p.id,
                        p_aceptar: true,
                      })
                    }
                  >
                    Aceptar
                  </button>
                  <button
                    className="btn-chico flex-1 border border-borde-control"
                    onClick={() =>
                      accion("responder_postulacion", {
                        p_postulacion: p.id,
                        p_aceptar: false,
                      })
                    }
                  >
                    No esta vez
                  </button>
                </div>
              </div>
            ))}
          </section>
        </>
      )}

      {/* Confirmados: contacto, asistencia y calificación */}
      {participo && contactos.length > 0 && (
        <section className="space-y-3">
          <h2 className="sobretitulo">Confirmados</h2>
          {contactos
            .filter((c) => c.jugador_id !== uid)
            .map((c) => {
              const post = aceptados.find((a) => a.jugador_id === c.jugador_id);
              const perfil = c.rol === "organizador" ? partido.organizador : post?.jugador;
              return (
                <div key={c.jugador_id} className="tarjeta space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    {perfil ? (
                      <FilaJugador futbol={partido.deporte === "futbol"} jugador={perfil} rol={c.rol} />
                    ) : (
                      <p>{c.nombre}</p>
                    )}
                    {c.telefono && !yaEmpezo && (
                      <a
                        className="btn-chico shrink-0 bg-verde text-sobre-verde"
                        href={enlaceWhatsapp(
                          c.telefono,
                          `Hola ${c.nombre}, te escribo por el partido en ${partido.cancha}`,
                        )}
                        target="_blank"
                        rel="noreferrer"
                      >
                        WhatsApp
                      </a>
                    )}
                    {c.rol !== "organizador" && (
                      <OpcionesPersona usuario={c.jugador_id} nombre={c.nombre} partido={id} onListo={cargar} />
                    )}
                  </div>
                  {soyOrganizador && yaEmpezo && post && (
                    <div className="flex gap-2">
                      <button
                        className={`btn-chico flex-1 border ${post.asistio === true ? "border-verde bg-verde text-sobre-verde" : "border-borde-control"}`}
                        onClick={() =>
                          accion("marcar_asistencia", {
                            p_postulacion: post.id,
                            p_asistio: true,
                          })
                        }
                      >
                        Llegó
                      </button>
                      <button
                        className={`btn-chico flex-1 border ${post.asistio === false ? "border-peligro bg-peligro text-tarjeta" : "border-borde-control"}`}
                        onClick={() =>
                          accion("marcar_asistencia", {
                            p_postulacion: post.id,
                            p_asistio: false,
                          })
                        }
                      >
                        No llegó
                      </button>
                    </div>
                  )}
                  {puedeCalificar && post?.asistio !== false && (
                    <Estrellas
                      valor={misNotas[c.jugador_id] ?? 0}
                      onChange={(n) =>
                        accion("calificar", {
                          p_partido: id,
                          p_calificado: c.jugador_id,
                          p_puntaje: n,
                        })
                      }
                    />
                  )}
                </div>
              );
            })}
        </section>
      )}

      {soyOrganizador && !yaEmpezo && partido.estado !== "cancelado" && (
        <button
          className="btn-chico w-full py-3 text-peligro hover:bg-error-fondo"
          onClick={() =>
            confirm("¿Cancelar el partido? Se avisará a los confirmados.") &&
            accion("cancelar_partido", { p_partido: id })
          }
        >
          Cancelar partido
        </button>
      )}
    </div>
  );
}

function FilaJugador({ jugador, rol, futbol }: { jugador: Perfil; rol?: string; futbol?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar nombre={jugador.nombre} foto={jugador.foto_url} />
      <div>
        <p className="font-semibold">
          {jugador.nombre}
          {rol === "organizador" && <span className="chip ml-2 border-caramelo/40 text-caramelo">Organiza</span>}
        </p>
        <p className="text-sm text-suave">
          {futbol && `${POSICIONES[jugador.posicion]} · `}
          {estrellas(jugador.calificacion_promedio)}
          {jugador.faltas > 0 && ` · ${jugador.faltas} falta${jugador.faltas > 1 ? "s" : ""}`}
        </p>
      </div>
    </div>
  );
}
