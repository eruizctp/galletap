import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { supabase } from "@/lib/supabase/navegador";
import { DEPORTES, MOTIVOS_REPORTE, mensajeError } from "@/lib/textos";
import type { Deporte } from "@/lib/tipos";
import { Cargando, MensajeError } from "@/componentes/Aviso";
import { IconoCheck } from "@/componentes/Iconos";

// Criterio de éxito del MVP (decidido con Eduardo, 2026-11-02).
const META_COMPLETADOS = 60;
const META_BUSQUEDAS = 100;
const META_VUELVEN = 40;
const META_MINUTOS = 60;
const META_FALTAS = 10;
const META_NOTA = 4;

interface Datos {
  publicadas: number;
  medidas: number;
  completadas: number;
  canceladas: number;
  organizadores: number;
  organizadores_medibles: number;
  organizadores_vuelven: number;
  minutos_mediana: number | null;
  cupos_llenados: number;
  asistencias_marcadas: number;
  faltas: number;
  nota_promedio: number | null;
  notas: number;
  jugadores: number;
  por_deporte: Record<string, number>;
  semanas: { semana: string; publicadas: number; completadas: number }[];
}

interface Reporte {
  id: string;
  motivo: string;
  detalle: string | null;
  creado_en: string;
  autor: string | null;
  reportado: string | null;
  reportes_al_mismo: number;
  partido_id: string | null;
}

const PERIODOS = [
  { v: "todo", texto: "Todo", dias: null },
  { v: "8s", texto: "8 semanas", dias: 56 },
  { v: "30d", texto: "30 días", dias: 30 },
] as const;

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

function Estado({ ok }: { ok: boolean | null }) {
  const [texto, color] =
    ok == null
      ? ["Sin datos aún", "text-suave"]
      : ok
        ? ["Cumple", "text-verde"]
        : ["Bajo la meta", "text-peligro"];
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-bold ${color}`}
    >
      <span className="h-2 w-2 rounded-full bg-current" />
      {texto}
    </span>
  );
}

function Indicador(props: {
  titulo: string;
  valor: string;
  meta: string;
  detalle: string;
  ok: boolean | null;
}) {
  return (
    <div className="tarjeta space-y-2">
      <p className="min-h-10 text-sm font-semibold leading-tight text-suave">
        {props.titulo}
      </p>
      <p className="titulo text-4xl">{props.valor}</p>
      <Estado ok={props.ok} />
      <p className="text-xs text-suave">
        Meta: {props.meta} · {props.detalle}
      </p>
    </div>
  );
}

const fecha = (iso: string) =>
  new Date(iso).toLocaleString("es-CL", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

// Tablero del piloto: solo lo ven los administradores (la base lo exige).
export default function Metricas() {
  const [periodo, setPeriodo] =
    useState<(typeof PERIODOS)[number]["v"]>("todo");
  const [datos, setDatos] = useState<Datos | null>(null);
  const [reportes, setReportes] = useState<Reporte[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const dias = PERIODOS.find((p) => p.v === periodo)!.dias;
    const desde = dias
      ? new Date(Date.now() - dias * 86_400_000).toISOString()
      : null;
    const [m, r] = await Promise.all([
      supabase().rpc("metricas_piloto", { p_desde: desde }),
      supabase().rpc("reportes_abiertos"),
    ]);
    if (m.error) return setError(mensajeError(m.error));
    setDatos(m.data as Datos);
    setReportes((r.data ?? []) as Reporte[]);
  }, [periodo]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function revisado(id: string) {
    await supabase().rpc("marcar_reporte_revisado", { p_reporte: id });
    await cargar();
  }

  if (error)
    return (
      <div className="space-y-4 py-10">
        <MensajeError texto={error} />
        <Link to="/perfil" className="btn-sec">
          Volver al perfil
        </Link>
      </div>
    );
  if (!datos) return <Cargando />;

  const tasa = pct(datos.completadas, datos.medidas);
  const vuelven = pct(
    datos.organizadores_vuelven,
    datos.organizadores_medibles,
  );
  const faltas = pct(datos.faltas, datos.asistencias_marcadas);
  const maxSemana = Math.max(1, ...datos.semanas.map((s) => s.publicadas));

  return (
    <div className="space-y-7">
      <header className="aparece">
        <p className="sobretitulo">Piloto</p>
        <h1 className="titulo mt-1 text-5xl">
          Cómo <span className="text-verde">vamos</span>
        </h1>
      </header>

      <div className="flex gap-2" role="tablist">
        {PERIODOS.map((p) => (
          <button
            key={p.v}
            role="tab"
            aria-selected={periodo === p.v}
            className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
              periodo === p.v
                ? "bg-verde text-sobre-verde"
                : "border border-borde-control text-suave hover:text-texto"
            }`}
            onClick={() => setPeriodo(p.v)}
          >
            {p.texto}
          </button>
        ))}
      </div>

      <section className="tarjeta-viva aparece space-y-3">
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold">Partidos completados</p>
          <Estado ok={tasa == null ? null : tasa >= META_COMPLETADOS} />
        </div>
        <p className="titulo text-7xl text-verde">
          {tasa == null ? "—" : `${tasa}%`}
        </p>
        <p className="text-sm text-suave">
          {datos.completadas} de {datos.medidas} partidos ya jugados llenaron
          sus cupos antes de la hora
          {datos.canceladas > 0 && ` (${datos.canceladas} cancelados)`}. Meta:{" "}
          {META_COMPLETADOS}% o más.
        </p>
        <div>
          <div className="flex justify-between text-xs text-suave">
            <span>Búsquedas publicadas</span>
            <span>
              {datos.publicadas} de {META_BUSQUEDAS}
            </span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-borde">
            <div
              className="h-full rounded-full bg-verde"
              style={{
                width: `${Math.min(100, (datos.publicadas / META_BUSQUEDAS) * 100)}%`,
              }}
            />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <Indicador
          titulo="Organizadores que vuelven"
          valor={vuelven == null ? "—" : `${vuelven}%`}
          meta={`${META_VUELVEN}%`}
          detalle={`${datos.organizadores_vuelven} de ${datos.organizadores_medibles} con 30 días`}
          ok={vuelven == null ? null : vuelven >= META_VUELVEN}
        />
        <Indicador
          titulo="Tiempo para llenar un cupo"
          valor={
            datos.minutos_mediana == null ? "—" : `${datos.minutos_mediana} min`
          }
          meta={`${META_MINUTOS} min`}
          detalle={`mediana de ${datos.cupos_llenados}`}
          ok={
            datos.minutos_mediana == null
              ? null
              : datos.minutos_mediana <= META_MINUTOS
          }
        />
        <Indicador
          titulo="Confirmados que no llegan"
          valor={faltas == null ? "—" : `${faltas}%`}
          meta={`${META_FALTAS}% o menos`}
          detalle={`${datos.faltas} de ${datos.asistencias_marcadas}`}
          ok={faltas == null ? null : faltas <= META_FALTAS}
        />
        <Indicador
          titulo="Nota de los sumados"
          valor={
            datos.nota_promedio == null
              ? "—"
              : Number(datos.nota_promedio).toFixed(1)
          }
          meta={`${META_NOTA} de 5`}
          detalle={`${datos.notas} notas`}
          ok={
            datos.nota_promedio == null
              ? null
              : datos.nota_promedio >= META_NOTA
          }
        />
      </section>

      <section>
        <h2 className="etiqueta">Por semana</h2>
        {datos.semanas.length === 0 ? (
          <p className="text-sm text-suave">Todavía no hay partidos jugados.</p>
        ) : (
          <div className="tarjeta space-y-2.5">
            {datos.semanas.map((s) => (
              <div key={s.semana} className="flex items-center gap-3 text-sm">
                <span className="w-14 shrink-0 text-suave">
                  {new Date(`${s.semana}T12:00:00`).toLocaleDateString(
                    "es-CL",
                    { day: "numeric", month: "short" },
                  )}
                </span>
                <div className="relative h-5 flex-1 overflow-hidden rounded-full bg-borde">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-borde-control"
                    style={{ width: `${(s.publicadas / maxSemana) * 100}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-verde"
                    style={{ width: `${(s.completadas / maxSemana) * 100}%` }}
                  />
                </div>
                <span className="w-12 shrink-0 text-right font-semibold">
                  {s.completadas}/{s.publicadas}
                </span>
              </div>
            ))}
            <p className="pt-1 text-xs text-suave">
              Verde: completados · gris: publicados (semana del partido)
            </p>
          </div>
        )}
      </section>

      <section>
        <h2 className="etiqueta">Comunidad</h2>
        <div className="tarjeta space-y-3 text-sm">
          <p>
            <strong>{datos.jugadores}</strong> perfiles ·{" "}
            <strong>{datos.organizadores}</strong> organizadores
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(datos.por_deporte).map(([d, n]) => (
              <span key={d} className={`chip-deporte tema-${d}`}>
                {DEPORTES[d as Deporte]?.nombre ?? d} · {n}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section>
        <h2 className="etiqueta">Reportes por revisar ({reportes.length})</h2>
        {reportes.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-suave">
            <IconoCheck className="h-4 w-4 text-verde" /> No hay reportes
            abiertos.
          </p>
        ) : (
          <ul className="space-y-2">
            {reportes.map((r) => (
              <li key={r.id} className="tarjeta space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">
                    {r.reportado ?? "Cuenta borrada"}
                    {r.reportes_al_mismo > 1 && (
                      <span className="ml-2 text-xs font-bold text-peligro">
                        {r.reportes_al_mismo} reportes
                      </span>
                    )}
                  </p>
                  <span className="shrink-0 text-xs text-suave">
                    {fecha(r.creado_en)}
                  </span>
                </div>
                <p className="text-sm">
                  {MOTIVOS_REPORTE[r.motivo] ?? r.motivo}
                </p>
                {r.detalle && (
                  <p className="text-sm text-suave">“{r.detalle}”</p>
                )}
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-suave">
                    De {r.autor ?? "cuenta borrada"}
                  </p>
                  <button
                    className="btn-chico border border-borde-control"
                    onClick={() => revisado(r.id)}
                  >
                    Revisado
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
