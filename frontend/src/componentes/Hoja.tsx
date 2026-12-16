import { useEffect } from "react";
import { createPortal } from "react-dom";
import { IconoX } from "@/componentes/Iconos";

// Hoja que sube desde abajo, sobre un fondo oscuro. Se cierra con Escape,
// tocando el fondo o la X.
export default function Hoja({
  titulo,
  abierta,
  onCerrar,
  children,
}: {
  titulo: string;
  abierta: boolean;
  onCerrar: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierta, onCerrar]);

  if (!abierta) return null;
  // Va directo en <body>: las pantallas tienen animación (transform) y eso
  // atraparía la hoja debajo de la barra de navegación.
  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={titulo}>
      <button aria-label="Cerrar" className="absolute inset-0 bg-fondo/80 backdrop-blur-sm" onClick={onCerrar} />
      <div className="hoja-sube relative w-full max-w-md rounded-t-[2rem] border border-b-0 border-borde bg-tarjeta px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="titulo text-3xl">{titulo}</h2>
          <button aria-label="Cerrar" className="btn-chico -mr-2 -mt-1 text-suave hover:text-texto" onClick={onCerrar}>
            <IconoX className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
