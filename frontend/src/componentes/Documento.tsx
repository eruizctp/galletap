import { Link, useNavigate } from "react-router";
import { IconoFlecha } from "@/componentes/Iconos";

// Página de texto (privacidad, términos, borrar cuenta). Se puede abrir sin sesión.
export default function Documento({
  sobretitulo,
  titulo,
  actualizado,
  children,
}: {
  sobretitulo: string;
  titulo: string;
  actualizado?: string;
  children: React.ReactNode;
}) {
  const navegar = useNavigate();
  return (
    <article className="space-y-6 pb-8">
      <button
        type="button"
        className="btn-chico -ml-3 text-suave hover:text-texto"
        onClick={() => (window.history.length > 1 ? navegar(-1) : navegar("/"))}
      >
        <IconoFlecha className="h-4 w-4 rotate-180" />
        Volver
      </button>
      <header className="aparece">
        <p className="sobretitulo">{sobretitulo}</p>
        <h1 className="titulo mt-1 text-5xl">{titulo}</h1>
        {actualizado && <p className="mt-3 text-xs text-suave">Actualizado el {actualizado}</p>}
      </header>
      <div className="documento space-y-5 text-[15px] leading-relaxed">{children}</div>
      <p className="border-t border-borde pt-5 text-xs text-suave">
        <Link to="/privacidad" className="underline-offset-4 hover:underline">
          Privacidad
        </Link>{" "}
        ·{" "}
        <Link to="/terminos" className="underline-offset-4 hover:underline">
          Términos
        </Link>{" "}
        ·{" "}
        <Link to="/borrar-cuenta" className="underline-offset-4 hover:underline">
          Borrar cuenta
        </Link>
      </p>
    </article>
  );
}
