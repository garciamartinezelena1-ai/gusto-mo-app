# Configurar el registro (móvil + email + Google) y lo que cuesta

## Qué está construido
- Un solo campo "mobile number o email": la app detecta cuál es y envía un código de 6 dígitos.
- Botón "Continuar con Google".
- Navegar, chatear y comprar: basta email o Google.
- **Publicar anuncios exige móvil verificado** (regla en la base de datos, migración 0007, además de la pantalla).

## Pasos en Supabase (Authentication)
1. **Providers → Email:** activado. Activa "Confirm email". Es el método principal.
2. **Providers → Phone:** activado y elige proveedor de SMS (Twilio Verify es la opción habitual; también MessageBird/Vonage).
   Sin proveedor de SMS el móvil NO funciona. Prueba con números reales de Globe, Smart y DITO antes de lanzar.
3. **Providers → Google:** crea credenciales OAuth en Google Cloud y pega Client ID y Secret.
   Android nativo: Google bloquea el login dentro de un WebView; se resuelve con el inicio de sesión nativo (pendiente de implementar y probar).
4. **URL Configuration:** Site URL = tu dominio; Redirect URLs = `https://TU-DOMINIO/auth/callback` y `com.gustomoph.app://auth/callback`.
5. **SMTP Settings:** conecta un servicio de correo propio (Resend o Brevo). El correo incluido en Supabase es solo para pruebas y está muy limitado.
6. **Rate limits y captcha:** limita códigos por hora y activa captcha (Cloudflare Turnstile o hCaptcha) para evitar abuso del SMS.

## Qué comprar además de Supabase (orden de importancia)
Los precios son aproximados y cambian: confírmalos al contratar.

| Qué | Para qué | Coste orientativo |
|---|---|---|
| Supabase Pro | Base de datos con copias de seguridad, sin pausas | ~25 USD/mes |
| Alojamiento web (Vercel Pro o similar) | La web y la app | Hobby gratis solo no comercial; Pro 20 USD/mes por usuario |
| Dominio | Tu dirección | .com: unos 10-15 USD/año (no verificado); .ph: ~46-53 USD/año o ~₱4.100 el primer año |
| Correo transaccional (Resend/Brevo) | Códigos por email | Resend gratis: 3.000/mes con tope de 100/día; Pro ~20 USD/mes |
| SMS (Twilio u otro) | Códigos por móvil, solo vendedores | **caro en Filipinas: ~0,17-0,24 USD por SMS** (+0,05 USD por verificación en Twilio Verify). Comparar con proveedores locales |
| Google Play | Publicar en Android | 25 USD una sola vez |
| Firebase | Notificaciones push en Android | gratis |
| Mapa (Mapbox o Google Maps) | Mapa real | gratis hasta cierto uso |
| Sentry (opcional) | Avisos de errores | gratis al inicio |
| PayMongo / Xendit | Cobros (más adelante) | sin cuota fija; tarjetas 3,125% + ₱13,39, GCash 2,23%, Maya 1,79% (sin IVA); retiros ₱10 |
| Abogado | Privacidad y términos reales | pago único |
| Apple Developer (más adelante) | App Store | 99 USD/año + Mac o servicio de compilación |

Orden de magnitud al lanzar: **25-50 USD/mes + SMS por uso**, más el dominio y la cuenta de Google Play.

## Avisos al móvil (push) — paso a paso
La pantalla de notificaciones dentro de la app funciona sin nada de esto. Los avisos que suenan en el móvil necesitan Firebase:
1. En Firebase (console.firebase.google.com) crea un proyecto y añade la app Android con el appId definitivo. Descarga `google-services.json` y ponlo en `android/app/`. Para iPhone, sube tu clave APNs (cuenta Apple Developer) en Project settings > Cloud Messaging.
2. En Firebase: Project settings > Service accounts > Generate new private key. Se descarga un archivo JSON. **No lo compartas por chat ni lo subas a GitHub.**
3. En Supabase > Edge Functions > Secrets añade `FCM_SERVICE_ACCOUNT` (todo el contenido del JSON) y `PUSH_WEBHOOK_SECRET` (un texto largo inventado por ti).
4. Despliega la función: `supabase functions deploy send-push --no-verify-jwt`.
5. En Supabase > Database > Webhooks crea uno: tabla `notifications`, evento INSERT, tipo "Supabase Edge Functions" > `send-push`, y añade la cabecera `x-webhook-secret` con el mismo texto del paso 3.
6. Prueba: con dos cuentas y la app instalada en un móvil real, manda un mensaje y comprueba que llega el aviso. Si no llega, mira Edge Functions > send-push > Logs.
Los tokens que Firebase marca como inválidos se borran solos. **Sin probar contra Firebase real.**
