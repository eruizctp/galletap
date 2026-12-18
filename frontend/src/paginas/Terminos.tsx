import Documento from "@/componentes/Documento";
import { CORREO_CONTACTO, DOMICILIO_RESPONSABLE, RESPONSABLE, RUT_RESPONSABLE } from "@/lib/textos";

export default function Terminos() {
  return (
    <Documento sobretitulo="Galletapp" titulo="Términos de uso" actualizado="18 de diciembre de 2026">
      <p>
        Al usar Galletapp aceptas estas reglas. Las ponemos para que los partidos se armen y se jueguen en buena onda.
        Galletapp es de <strong>{RESPONSABLE}</strong>, RUT {RUT_RESPONSABLE}, con domicilio en{" "}
        {DOMICILIO_RESPONSABLE}.
      </p>

      <h2>Qué es Galletapp</h2>
      <p>
        Un lugar para avisar que a tu partido le faltan jugadores y para encontrar partidos cerca. Es gratis. No somos
        dueños de las canchas, no organizamos los partidos ni cobramos por ellos: cada partido es responsabilidad de
        quien lo organiza y de quienes juegan.
      </p>

      <h2>Tu cuenta</h2>
      <ul>
        <li>Debes ser mayor de 18 años y usar tu propio correo y número de celular.</li>
        <li>Usa tu nombre o un apodo reconocible y una foto tuya o ninguna.</li>
        <li>Puedes borrar tu cuenta cuando quieras desde Perfil.</li>
      </ul>

      <h2>Cómo jugamos</h2>
      <ul>
        <li>Si te confirman, ve. Si no puedes, avisa en la app lo antes posible.</li>
        <li>No llegar sin avisar cuenta como falta. Con 2 faltas en 90 días la cuenta se bloquea 14 días.</li>
        <li>Publica solo partidos reales, dentro de las próximas 24 horas.</li>
        <li>Trata bien a todos, dentro y fuera de la cancha.</li>
      </ul>

      <h2>Lo que no se permite</h2>
      <p>
        <strong>Tolerancia cero</strong> con insultos, acoso, discriminación, amenazas, contenido sexual o violento,
        perfiles falsos, spam y uso de los celulares de otros para algo distinto a coordinar el partido. Puedes
        reportar o bloquear a cualquier persona desde el botón ⋯ junto a su nombre. Revisamos los reportes en menos de
        24 horas y podemos suspender o eliminar cuentas que no cumplan estas reglas.
      </p>

      <h2>Responsabilidad</h2>
      <p>
        El deporte tiene riesgos. Cada persona juega bajo su propia responsabilidad y cuida sus cosas. Galletapp no
        responde por lesiones, daños, cobros de la cancha ni acuerdos entre jugadores.
      </p>

      <h2>Contacto</h2>
      <p>
        Dudas o problemas: <a href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>. Estos términos se rigen por las
        leyes de Chile.
      </p>
    </Documento>
  );
}
