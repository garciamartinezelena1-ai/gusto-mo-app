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
4. **URL Configuration:** Site URL = tu dominio; Redirect URLs = `https://TU-DOMINIO/auth/callback` y `ph.gustomo.app://auth/callback`.
5. **SMTP Settings:** conecta un servicio de correo propio (Resend o Brevo). El correo incluido en Supabase es solo para pruebas y está muy limitado.
6. **Rate limits y captcha:** limita códigos por hora y activa captcha (Cloudflare Turnstile o hCaptcha) para evitar abuso del SMS.

## Qué comprar además de Supabase (orden de importancia)
Los precios son aproximados y cambian: confírmalos al contratar.

| Qué | Para qué | Coste orientativo |
|---|---|---|
| Supabase Pro | Base de datos con copias de seguridad, sin pausas | ~25 USD/mes |
| Alojamiento web (Vercel Pro o similar) | La web y la app | gratis solo para uso no comercial; ~20 USD/mes comercial |
| Dominio | Tu dirección | ~10-15 USD/año (.com); .ph suele costar más |
| Correo transaccional (Resend/Brevo) | Códigos por email | gratis al inicio |
| SMS (Twilio u otro) | Códigos por móvil, solo vendedores | unos céntimos de dólar por SMS; se paga por uso |
| Google Play | Publicar en Android | 25 USD una sola vez |
| Firebase | Notificaciones push en Android | gratis |
| Mapa (Mapbox o Google Maps) | Mapa real | gratis hasta cierto uso |
| Sentry (opcional) | Avisos de errores | gratis al inicio |
| PayMongo / Xendit | Cobros (más adelante) | sin cuota fija, comisión por operación |
| Abogado | Privacidad y términos reales | pago único |
| Apple Developer (más adelante) | App Store | 99 USD/año + Mac o servicio de compilación |

Orden de magnitud al lanzar: **25-50 USD/mes + SMS por uso**, más el dominio y la cuenta de Google Play.
