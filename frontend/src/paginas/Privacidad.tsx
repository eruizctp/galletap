import Documento from "@/componentes/Documento";
import { CORREO_CONTACTO, DOMICILIO_RESPONSABLE, RESPONSABLE, RUT_RESPONSABLE } from "@/lib/textos";

export default function Privacidad() {
  return (
    <Documento sobretitulo="Galletapp" titulo="Privacidad" actualizado="18 de diciembre de 2026">
      <p>
        Galletapp sirve para completar partidos a los que les faltan jugadores. Para eso necesitamos algunos datos
        tuyos. Aquí te contamos cuáles, para qué y con quién se comparten. Responsable: <strong>{RESPONSABLE}</strong>,
        RUT {RUT_RESPONSABLE}, con domicilio en {DOMICILIO_RESPONSABLE}. Contacto <a href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>.
      </p>

      <h2>Qué datos usamos</h2>
      <ul>
        <li>
          <strong>Tu correo</strong> (o tu cuenta de Google, si entras con ella), para ingresar.
        </li>
        <li>
          <strong>Tu celular</strong>, para coordinar el partido por WhatsApp.
        </li>
        <li>
          <strong>Tu ficha</strong>: nombre o apodo, foto (opcional), deportes, posición y hasta cuántos km quieres ir.
        </li>
        <li>
          <strong>Tu ubicación</strong>: la del momento, cuando buscas partidos o te apuntas, y la zona que guardas en
          tu perfil para recibir avisos. No guardamos un historial de dónde has estado.
        </li>
        <li>
          <strong>Tu actividad</strong>: partidos que organizas, a cuáles te apuntas, notas que das y recibes, y faltas.
        </li>
        <li>
          <strong>Avisos</strong>: el identificador de tu navegador para mandarte notificaciones, si las
          activas.
        </li>
        <li>
          <strong>Reportes y bloqueos</strong> que haces o que te hacen.
        </li>
        <li>
          <strong>Errores técnicos</strong> de la app, para poder arreglarlos.
        </li>
      </ul>

      <h2>Quién ve qué</h2>
      <ul>
        <li>Otros usuarios ven tu nombre, foto, posición, nota promedio y faltas.</li>
        <li>
          <strong>Tu celular solo lo ven</strong> el organizador y los jugadores confirmados de un mismo partido, para
          coordinarse.
        </li>
        <li>Nadie ve tu ubicación exacta: solo la distancia aproximada a la cancha.</li>
        <li>No vendemos tus datos ni mostramos publicidad.</li>
      </ul>

      <h2>Servicios que usamos</h2>
      <p>
        Guardamos los datos en Supabase (servidores en Canadá) y publicamos la app con Vercel (Estados Unidos). Si
        entras con Google, Google nos confirma tu correo, nombre y foto. Las búsquedas de direcciones usan OpenStreetMap, los
        avisos pasan por el servicio de notificaciones de tu navegador, y los errores se registran en Sentry. Cada uno trata los datos solo para
        prestarnos ese servicio.
      </p>

      <h2>Cuánto tiempo</h2>
      <p>
        Mientras tengas tu cuenta. Si la borras, se elimina todo de inmediato. Los reportes que hiciste o recibiste se
        guardan sin tu nombre, para cuidar a la comunidad.
      </p>

      <h2>Tus derechos</h2>
      <p>
        Según la ley chilena de protección de datos personales puedes pedir acceso, corrección, eliminación, oposición
        y portabilidad de tus datos. Corrige tu ficha en Perfil, borra tu cuenta desde Perfil → Borrar mi cuenta, o
        escríbenos a <a href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a> y respondemos dentro de 15 días
        hábiles.
      </p>

      <h2>Edad</h2>
      <p>Galletapp es para mayores de 18 años.</p>

      <h2>Cambios</h2>
      <p>Si cambiamos esta política te avisaremos en la app antes de que el cambio rija.</p>
    </Documento>
  );
}
