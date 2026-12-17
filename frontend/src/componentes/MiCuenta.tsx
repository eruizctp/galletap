import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { supabase } from "@/lib/supabase/navegador";
import { mensajeError } from "@/lib/textos";
import Avatar from "@/componentes/Avatar";
import { MensajeError } from "@/componentes/Aviso";
import Hoja from "@/componentes/Hoja";

interface Bloqueado {
  id: string;
  nombre: string;
  foto_url: string | null;
}

// Parte final del perfil: personas bloqueadas, documentos legales y borrar la cuenta.
export default function MiCuenta({ uid }: { uid: string }) {
  const navegar = useNavigate();
  const [bloqueados, setBloqueados] = useState<Bloqueado[]>([]);
  const [borrando, setBorrando] = useState(false);
  const [confirmacion, setConfirmacion] = useState("");
  const [hojaBorrar, setHojaBorrar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);

  const cargar = useCallback(async () => {
    const { data } = await supabase().rpc("mis_bloqueados");
    setBloqueados((data ?? []) as Bloqueado[]);
  }, []);

  useEffect(() => {
    cargar();
    supabase()
      .rpc("soy_admin")
      .then(({ data }) => setAdmin(data === true));
  }, [cargar]);

  async function desbloquear(id: string) {
    await supabase().rpc("desbloquear", { p_usuario: id });
    await cargar();
  }

  async function salir() {
    await supabase().auth.signOut();
    navegar("/", { replace: true });
  }

  async function borrarCuenta() {
    setBorrando(true);
    setError(null);
    // Primero las fotos (perfil y canchas), que Supabase no deja borrar desde la base.
    const fotos = supabase().storage.from("fotos");
    const [raiz, partidos] = await Promise.all([fotos.list(uid), fotos.list(`${uid}/partidos`)]);
    const rutas = [
      ...(raiz.data ?? []).filter((f) => f.id).map((f) => `${uid}/${f.name}`),
      ...(partidos.data ?? []).filter((f) => f.id).map((f) => `${uid}/partidos/${f.name}`),
    ];
    if (rutas.length) await fotos.remove(rutas);

    const { error } = await supabase().rpc("eliminar_cuenta");
    if (error) {
      setBorrando(false);
      setError(mensajeError(error));
      return;
    }
    await supabase().auth.signOut({ scope: "local" });
    navegar("/borrar-cuenta?listo=1", { replace: true });
  }

  return (
    <div className="space-y-7">
      {admin && (
        <Link to="/metricas" className="btn-sec">
          Métricas del piloto
        </Link>
      )}
      <button type="button" className="btn-sec" onClick={salir}>
        Cerrar sesión
      </button>

      <section>
        <h2 className="etiqueta">Bloqueados</h2>
        {bloqueados.length === 0 ? (
          <p className="text-sm text-suave">No has bloqueado a nadie.</p>
        ) : (
          <ul className="space-y-2">
            {bloqueados.map((b) => (
              <li key={b.id} className="tarjeta flex items-center gap-3 py-3">
                <Avatar nombre={b.nombre} foto={b.foto_url} tam={36} />
                <p className="flex-1 font-semibold">{b.nombre}</p>
                <button className="btn-chico border border-borde-control" onClick={() => desbloquear(b.id)}>
                  Desbloquear
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3 border-t border-borde pt-6">
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-suave">
          <Link to="/privacidad" className="underline-offset-4 hover:text-texto hover:underline">
            Privacidad
          </Link>
          <Link to="/terminos" className="underline-offset-4 hover:text-texto hover:underline">
            Términos de uso
          </Link>
        </nav>
        <button
          type="button"
          className="btn-chico -ml-3 text-peligro hover:bg-error-fondo"
          onClick={() => {
            setConfirmacion("");
            setError(null);
            setHojaBorrar(true);
          }}
        >
          Borrar mi cuenta
        </button>
      </section>

      <Hoja titulo="¿Borrar tu cuenta?" abierta={hojaBorrar} onCerrar={() => !borrando && setHojaBorrar(false)}>
        <div className="space-y-4">
          <p className="text-suave">
            Se borran para siempre tu perfil, tu foto, tus partidos, tus postulaciones y tus calificaciones. Si estabas
            confirmado en un partido, tu cupo queda libre. No se puede deshacer.
          </p>
          <div>
            <label className="etiqueta" htmlFor="confirmar-borrar">
              Escribe BORRAR para confirmar
            </label>
            <input
              id="confirmar-borrar"
              className="campo"
              autoComplete="off"
              autoCapitalize="characters"
              value={confirmacion}
              onChange={(e) => setConfirmacion(e.target.value)}
            />
          </div>
          <MensajeError texto={error} />
          <button
            className="btn-sec border-peligro bg-error-fondo text-error-texto"
            disabled={confirmacion.trim().toUpperCase() !== "BORRAR" || borrando}
            onClick={borrarCuenta}
          >
            {borrando ? "Borrando…" : "Borrar mi cuenta"}
          </button>
        </div>
      </Hoja>
    </div>
  );
}
