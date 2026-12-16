import { useState } from "react";
import { supabase } from "@/lib/supabase/navegador";
import { MOTIVOS_REPORTE, mensajeError } from "@/lib/textos";
import { IconoBandera, IconoBloqueo, IconoCheck, IconoPuntos } from "@/componentes/Iconos";
import { MensajeError } from "@/componentes/Aviso";
import Hoja from "@/componentes/Hoja";

type Paso = "menu" | "reportar" | "bloquear" | "listo";

// Botón "⋯" junto a otra persona: reportarla o bloquearla.
// Lo piden App Store y Google Play a toda app con perfiles de usuarios.
export default function OpcionesPersona({
  usuario,
  nombre,
  partido,
  onListo,
}: {
  usuario: string;
  nombre: string;
  partido?: string;
  onListo?: () => void;
}) {
  const [abierta, setAbierta] = useState(false);
  const [paso, setPaso] = useState<Paso>("menu");
  const [motivo, setMotivo] = useState<string | null>(null);
  const [detalle, setDetalle] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState("");

  function abrir() {
    setPaso("menu");
    setMotivo(null);
    setDetalle("");
    setError(null);
    setAbierta(true);
  }

  function cerrar() {
    setAbierta(false);
    if (paso === "listo") onListo?.();
  }

  async function enviar(fn: "reportar" | "bloquear") {
    setEnviando(true);
    setError(null);
    const args =
      fn === "reportar"
        ? { p_usuario: usuario, p_motivo: motivo, p_detalle: detalle || null, p_partido: partido ?? null }
        : { p_usuario: usuario };
    const { error } = await supabase().rpc(fn, args);
    setEnviando(false);
    if (error) {
      setError(mensajeError(error));
      return;
    }
    setMensaje(
      fn === "reportar"
        ? `Gracias. Revisaremos el reporte en menos de 24 horas. Bloqueamos a ${nombre}: ya no verás sus partidos ni verá los tuyos.`
        : `Bloqueaste a ${nombre}. Ya no verás sus partidos ni verá los tuyos. Puedes desbloquear desde tu perfil.`,
    );
    setPaso("listo");
  }

  const titulos: Record<Paso, string> = {
    menu: nombre,
    reportar: `Reportar a ${nombre}`,
    bloquear: `¿Bloquear a ${nombre}?`,
    listo: "Listo",
  };

  return (
    <>
      <button
        type="button"
        aria-label={`Más opciones sobre ${nombre}`}
        className="btn-chico shrink-0 text-suave hover:text-texto"
        onClick={abrir}
      >
        <IconoPuntos className="h-5 w-5" />
      </button>
      <Hoja titulo={titulos[paso]} abierta={abierta} onCerrar={cerrar}>
        {paso === "menu" && (
          <div className="space-y-2">
            <button className="btn-sec justify-start" onClick={() => setPaso("reportar")}>
              <IconoBandera className="h-5 w-5 text-peligro" />
              Reportar
            </button>
            <button className="btn-sec justify-start" onClick={() => setPaso("bloquear")}>
              <IconoBloqueo className="h-5 w-5 text-suave" />
              Bloquear
            </button>
          </div>
        )}

        {paso === "reportar" && (
          <div className="space-y-4">
            <p className="text-sm text-suave">¿Qué pasó? Nadie más verá tu reporte.</p>
            <div className="space-y-2" role="radiogroup" aria-label="Motivo">
              {Object.entries(MOTIVOS_REPORTE).map(([v, t]) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={motivo === v}
                  onClick={() => setMotivo(v)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-bold transition-colors ${
                    motivo === v ? "border-verde bg-verde/10 text-texto" : "border-borde-control text-suave"
                  }`}
                >
                  {t}
                  {motivo === v && <IconoCheck className="h-5 w-5 text-verde" />}
                </button>
              ))}
            </div>
            <textarea
              className="campo min-h-24"
              placeholder="Cuéntanos más (opcional)"
              maxLength={500}
              value={detalle}
              onChange={(e) => setDetalle(e.target.value)}
              aria-label="Detalle"
            />
            <MensajeError texto={error} />
            <button className="btn" disabled={!motivo || enviando} onClick={() => enviar("reportar")}>
              {enviando ? "Enviando…" : "Enviar reporte"}
            </button>
          </div>
        )}

        {paso === "bloquear" && (
          <div className="space-y-4">
            <p className="text-suave">
              No verás sus partidos, no verá los tuyos y no les llegarán avisos entre ustedes. No le avisamos que lo
              bloqueaste.
            </p>
            <MensajeError texto={error} />
            <button
              className="btn-sec border-peligro text-peligro"
              disabled={enviando}
              onClick={() => enviar("bloquear")}
            >
              {enviando ? "Bloqueando…" : "Bloquear"}
            </button>
          </div>
        )}

        {paso === "listo" && (
          <div className="space-y-4">
            <p className="flex items-start gap-3 text-suave">
              <IconoCheck className="mt-0.5 h-5 w-5 shrink-0 text-verde" />
              {mensaje}
            </p>
            <button className="btn" onClick={cerrar}>
              Entendido
            </button>
          </div>
        )}
      </Hoja>
    </>
  );
}
