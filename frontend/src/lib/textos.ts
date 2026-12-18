import type { Deporte, EstadoPostulacion, Nivel, Posicion } from "./tipos";

// Deportes y formatos (jugadores por equipo). Debe calzar con
// modalidad_valida() en supabase/migrations/20261215000001_mas_deportes.sql.
export const DEPORTES: Record<Deporte, { nombre: string; formatos: { n: number; corto: string }[] }> = {
  futbol: {
    nombre: "Fútbol",
    formatos: [5, 6, 7].map((n) => ({ n, corto: `F${n}` })),
  },
  padel: { nombre: "Pádel", formatos: [{ n: 2, corto: "Dobles" }] },
  tenis: {
    nombre: "Tenis",
    formatos: [
      { n: 1, corto: "Singles" },
      { n: 2, corto: "Dobles" },
    ],
  },
  basquetbol: {
    nombre: "Básquetbol",
    formatos: [3, 5].map((n) => ({ n, corto: `${n}x${n}` })),
  },
  voleibol: {
    nombre: "Vóleibol",
    formatos: [2, 4, 6].map((n) => ({ n, corto: `${n}x${n}` })),
  },
};

// Clase del tema de color de un deporte (ver index.css; fútbol usa el verde de siempre).
export function tema(deporte: Deporte) {
  return `tema-${deporte}`;
}

// Foto del partido: la que subió el organizador o la portada de su deporte.
export function fotoPartido(deporte: Deporte, foto: string | null | undefined): string {
  return foto || `/canchas/${deporte}.jpg`;
}

// "Fútbol 7", "Pádel", "Tenis dobles", "Básquetbol 3x3".
export function nombreModalidad(deporte: Deporte, formato: number): string {
  const d = DEPORTES[deporte] ?? DEPORTES.futbol;
  if (deporte === "futbol") return `${d.nombre} ${formato}`;
  if (d.formatos.length === 1) return d.nombre;
  const f = d.formatos.find((x) => x.n === formato);
  return f ? `${d.nombre} ${f.corto.toLowerCase()}` : d.nombre;
}

export const POSICIONES: Record<Posicion, string> = {
  cualquiera: "Donde me pongan",
  arquero: "Arquero",
  defensa: "Defensa",
  medio: "Mediocampo",
  delantero: "Delantero",
};

export const MOTIVOS_REPORTE: Record<string, string> = {
  ofensivo: "Insultos, acoso o mala conducta",
  foto: "Foto o nombre inapropiado",
  falso: "Perfil falso o spam",
  peligro: "Me sentí en peligro",
  otro: "Otra cosa",
};

// Datos legales y de contacto (privacidad, términos, borrar cuenta).
// Razón social, RUT, domicilio y correo confirmados por Eduardo (2026-12-18).
// TODO(Eduardo): confirmar la edad mínima (18).
export const RESPONSABLE = "Impulse AI SpA";
export const RUT_RESPONSABLE = "78.479.762-7";
export const DOMICILIO_RESPONSABLE = "Av. Padre Hurtado 1301, depto. 141, Las Condes, Santiago";
export const CORREO_CONTACTO = "eduardo@galletapp.cl";

export const NIVELES: Record<Nivel, string> = {
  recreativo: "Recreativo",
  intermedio: "Intermedio",
  competitivo: "Competitivo",
};

export const ESTADOS: Record<EstadoPostulacion, string> = {
  pendiente: "Esperando al organizador",
  aceptado: "Confirmado",
  rechazado: "No quedaste",
  retirado: "Te retiraste",
};

const ZONA = "America/Santiago";

// "hoy 21:00", "mañana 10:30" o "sáb 12 21:00".
export function horaPartido(iso: string): string {
  const fecha = new Date(iso);
  const dia = (d: Date) => d.toLocaleDateString("es-CL", { timeZone: ZONA });
  const hora = fecha.toLocaleTimeString("es-CL", {
    timeZone: ZONA,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const hoy = new Date();
  const manana = new Date(hoy.getTime() + 86_400_000);
  if (dia(fecha) === dia(hoy)) return `hoy ${hora}`;
  if (dia(fecha) === dia(manana)) return `mañana ${hora}`;
  const corto = fecha.toLocaleDateString("es-CL", {
    timeZone: ZONA,
    weekday: "short",
    day: "numeric",
  });
  return `${corto} ${hora}`;
}

export function estrellas(promedio: number | null | undefined): string {
  if (promedio == null) return "Nuevo";
  return `★ ${Number(promedio).toFixed(1)}`;
}

// Enlace para abrir WhatsApp con un número chileno (+569...).
export function enlaceWhatsapp(telefono: string, texto?: string): string {
  const numero = telefono.replace(/\D/g, "");
  return `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

// Normaliza un celular chileno a +569XXXXXXXX. Devuelve null si no es válido.
export function normalizarCelular(entrada: string): string | null {
  let d = entrada.replace(/\D/g, "");
  if (d.startsWith("56")) d = d.slice(2);
  if (d.length === 8) d = "9" + d;
  if (d.length !== 9 || !d.startsWith("9")) return null;
  return `+56${d}`;
}

export function mensajeError(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: string }).message);
  return "Algo falló. Intenta de nuevo.";
}
