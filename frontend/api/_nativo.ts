import { connect } from "node:http2";
import { createSign, sign } from "node:crypto";

// Envío de avisos a la app instalada, sin librerías extra:
// - iPhone: directo a APNs con la llave .p8 de Apple.
// - Android: Firebase Cloud Messaging (API v1) con una cuenta de servicio.
// Si faltan las variables de un lado, ese lado simplemente no se usa.

export interface AvisoNativo {
  titulo: string;
  cuerpo: string;
  url: string;
  clave: string;
}

// Resultado: "ok", "token-muerto" (borrar la suscripción) o "error".
export type Resultado = "ok" | "token-muerto" | "error";

const b64url = (x: Buffer | string) => Buffer.from(x).toString("base64url");

// ---------------------------------------------------------------------------
// APNs (iPhone)
// ---------------------------------------------------------------------------

let jwtApns: { token: string; creado: number } | null = null;

function tokenApns(llave: string, keyId: string, teamId: string) {
  // Apple acepta el mismo token por hasta 1 hora; se renueva cada 50 min.
  if (jwtApns && Date.now() - jwtApns.creado < 50 * 60_000) return jwtApns.token;
  const cabecera = b64url(JSON.stringify({ alg: "ES256", kid: keyId }));
  const datos = b64url(JSON.stringify({ iss: teamId, iat: Math.floor(Date.now() / 1000) }));
  const firma = sign("sha256", Buffer.from(`${cabecera}.${datos}`), { key: llave, dsaEncoding: "ieee-p1363" });
  jwtApns = { token: `${cabecera}.${datos}.${b64url(firma)}`, creado: Date.now() };
  return jwtApns.token;
}

export function apnsConfigurado() {
  const { APNS_KEY_P8, APNS_KEY_ID, APNS_TEAM_ID, APNS_BUNDLE_ID } = process.env;
  return !!(APNS_KEY_P8 && APNS_KEY_ID && APNS_TEAM_ID && APNS_BUNDLE_ID);
}

export async function enviarApns(tokens: string[], aviso: AvisoNativo): Promise<Map<string, Resultado>> {
  const { APNS_KEY_P8, APNS_KEY_ID, APNS_TEAM_ID, APNS_BUNDLE_ID, APNS_SANDBOX } = process.env;
  const resultados = new Map<string, Resultado>();
  if (!tokens.length || !apnsConfigurado()) return resultados;

  const llave = APNS_KEY_P8!.replace(/\\n/g, "\n");
  const jwt = tokenApns(llave, APNS_KEY_ID!, APNS_TEAM_ID!);
  const host = APNS_SANDBOX === "1" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
  const cuerpo = JSON.stringify({
    aps: { alert: { title: aviso.titulo, body: aviso.cuerpo }, sound: "default", "thread-id": aviso.clave.split(":")[0] },
    url: aviso.url,
  });

  const sesion = connect(host);
  try {
    await Promise.all(
      tokens.map(
        (token) =>
          new Promise<void>((listo) => {
            const req = sesion.request({
              ":method": "POST",
              ":path": `/3/device/${token}`,
              authorization: `bearer ${jwt}`,
              "apns-topic": APNS_BUNDLE_ID!,
              "apns-push-type": "alert",
              "apns-priority": "10",
              "apns-expiration": String(Math.floor(Date.now() / 1000) + 3600),
            });
            let estado = 0;
            let respuesta = "";
            req.on("response", (h) => (estado = Number(h[":status"])));
            req.on("data", (d) => (respuesta += d));
            req.on("end", () => {
              const razon = respuesta ? (JSON.parse(respuesta) as { reason?: string }).reason : undefined;
              resultados.set(
                token,
                estado === 200
                  ? "ok"
                  : estado === 410 || razon === "BadDeviceToken" || razon === "Unregistered"
                    ? "token-muerto"
                    : "error",
              );
              listo();
            });
            req.on("error", () => {
              resultados.set(token, "error");
              listo();
            });
            req.end(cuerpo);
          }),
      ),
    );
  } finally {
    sesion.close();
  }
  return resultados;
}

// ---------------------------------------------------------------------------
// FCM (Android)
// ---------------------------------------------------------------------------

interface CuentaServicio {
  project_id: string;
  client_email: string;
  private_key: string;
}

let accesoFcm: { token: string; vence: number } | null = null;

function cuentaFcm(): CuentaServicio | null {
  const crudo = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!crudo) return null;
  try {
    return JSON.parse(crudo) as CuentaServicio;
  } catch {
    return null;
  }
}

export function fcmConfigurado() {
  return cuentaFcm() != null;
}

async function tokenFcm(cuenta: CuentaServicio) {
  if (accesoFcm && accesoFcm.vence > Date.now() + 60_000) return accesoFcm.token;
  const ahora = Math.floor(Date.now() / 1000);
  const cabecera = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const datos = b64url(
    JSON.stringify({
      iss: cuenta.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: ahora,
      exp: ahora + 3600,
    }),
  );
  const firmador = createSign("RSA-SHA256");
  firmador.update(`${cabecera}.${datos}`);
  const firma = b64url(firmador.sign(cuenta.private_key));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${cabecera}.${datos}.${firma}`,
    }),
  });
  if (!r.ok) throw new Error(`Firebase no entregó acceso (${r.status})`);
  const j = (await r.json()) as { access_token: string; expires_in: number };
  accesoFcm = { token: j.access_token, vence: Date.now() + j.expires_in * 1000 };
  return accesoFcm.token;
}

export async function enviarFcm(tokens: string[], aviso: AvisoNativo): Promise<Map<string, Resultado>> {
  const resultados = new Map<string, Resultado>();
  const cuenta = cuentaFcm();
  if (!tokens.length || !cuenta) return resultados;
  const acceso = await tokenFcm(cuenta);
  await Promise.all(
    tokens.map(async (token) => {
      try {
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${cuenta.project_id}/messages:send`, {
          method: "POST",
          headers: { authorization: `Bearer ${acceso}`, "content-type": "application/json" },
          body: JSON.stringify({
            message: {
              token,
              notification: { title: aviso.titulo, body: aviso.cuerpo },
              data: { url: aviso.url },
              android: { priority: "high", ttl: "3600s", notification: { tag: aviso.clave } },
            },
          }),
        });
        if (r.ok) resultados.set(token, "ok");
        else {
          const texto = await r.text();
          resultados.set(token, r.status === 404 || texto.includes("UNREGISTERED") ? "token-muerto" : "error");
        }
      } catch {
        resultados.set(token, "error");
      }
    }),
  );
  return resultados;
}
