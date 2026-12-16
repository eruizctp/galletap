import { Link, useSearchParams } from "react-router";
import Documento from "@/componentes/Documento";
import { IconoCheck } from "@/componentes/Iconos";
import { CORREO_CONTACTO } from "@/lib/textos";

// Página pública para borrar la cuenta (Google Play pide un enlace web).
export default function BorrarCuenta() {
  const [params] = useSearchParams();
  if (params.get("listo")) {
    return (
      <div className="flex flex-col items-center gap-5 py-16 text-center">
        <span className="rebota flex h-20 w-20 items-center justify-center rounded-full bg-verde text-sobre-verde shadow-[0_0_40px_-8px_var(--brillo)]">
          <IconoCheck className="h-10 w-10" />
        </span>
        <h1 className="titulo text-5xl">Cuenta borrada</h1>
        <p className="max-w-[30ch] text-suave">Borramos tu cuenta y tus datos. Ojalá te volvamos a ver en la cancha.</p>
        <Link to="/" className="btn-sec mt-4">
          Volver al inicio
        </Link>
      </div>
    );
  }
  return (
    <Documento sobretitulo="Galletapp" titulo="Borrar tu cuenta">
      <p>Puedes borrar tu cuenta de Galletapp y todos tus datos cuando quieras.</p>
      <h2>Desde la app</h2>
      <ul>
        <li>
          <Link to="/ingresar">Ingresa</Link> con tu número de celular.
        </li>
        <li>
          Ve a <strong>Perfil</strong> y toca <strong>Borrar mi cuenta</strong> al final.
        </li>
        <li>Escribe BORRAR para confirmar.</li>
      </ul>
      <h2>Si ya no tienes la app o el número</h2>
      <p>
        Escríbenos a <a href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a> desde tu correo, con el número con que
        te registraste. La borramos dentro de 15 días hábiles.
      </p>
      <h2>Qué se borra</h2>
      <p>
        Tu número, perfil, foto, partidos, postulaciones, calificaciones y suscripciones de avisos, de inmediato y para
        siempre. Los reportes que hiciste o recibiste se guardan sin tu nombre.
      </p>
    </Documento>
  );
}
