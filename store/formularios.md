# Respuestas para los formularios de las tiendas (borrador basado en lo que la app hace HOY)

Revisa cada respuesta contra la app el día del envío. Si cambias algo (anuncios, analítica, pagos), cambia aquí también.
Mentir en estos formularios es motivo de retirada de la app.

## Google Play · Seguridad de los datos (Data safety)
**¿Recoge o comparte datos?** Sí recoge. **Cifrado en tránsito:** sí (HTTPS). **Puede el usuario pedir que se borren:** sí, dentro de la app (Yo > Eliminar mi cuenta) y en la URL pública `https://TU-DOMINIO/account-deletion`.

| Tipo de dato | Recogido | Compartido con terceros* | Para qué | Opcional |
|---|---|---|---|---|
| Correo electrónico | Sí | No | Cuenta / inicio de sesión | No (es obligatorio) |
| Número de teléfono | **No se recoge** (la verificación es por email confirmado) | - | - | - |
| Nombre | Sí | No | Funciones de la app (perfil público) | No |
| Fotos | Sí (anuncios, perfil y chat) | No | Funciones de la app (fotos de anuncios, avatar y chat) | Sí |
| Mensajes (chat) | Sí | No | Funciones de la app | Sí |
| Ubicación aproximada | **No se recoge** (se calcula el pueblo en el móvil, las coordenadas no se envían ni guardan) | - | - | - |
| Identificadores de dispositivo (token de notificaciones) | Sí | No | Funciones de la app (notificaciones) | Sí |
| Contenido generado por el usuario (anuncios, reseñas, reportes) | Sí | No | Funciones de la app | Sí |

*Los proveedores que tratan datos solo para dar el servicio (Supabase, Vercel, Resend, Cloudflare, Firebase, Google al iniciar sesión) se declaran como "procesadores de servicio", que Google NO cuenta como compartir. Confirma con su política vigente.
- **Publicidad / analítica:** ninguna hoy. Si añades alguna, actualiza esto.
- **Compras:** la app nativa NO muestra ni vende planes (se ocultan en las apps); los planes se pagan manualmente en la web. Por eso no se usa Google Play Billing. Si algún día se venden planes dentro de la app, hará falta Play Billing.
- **Contenido generado por usuarios:** sí, con reportar, bloquear y moderación (necesario para la política UGC).
- **Público objetivo:** 18+ (coherente con los Términos).

## Apple · Etiquetas de privacidad (App Privacy)
**Datos vinculados a la identidad del usuario, usados para "Funcionalidad de la app"** (ninguno para seguimiento/tracking, ninguno para publicidad):
- Información de contacto: correo y nombre (no se recoge teléfono).
- Contenido del usuario: fotos, mensajes, otro contenido (anuncios, reseñas).
- Identificadores: ID de usuario, token de dispositivo (notificaciones).
No se declara "Ubicación" mientras la app no envíe coordenadas al servidor. **No usa el seguimiento** (sin ATT).

## Apple · otras respuestas
- **Sign in with Apple (4.8):** si ofreces Google, puede exigirse una opción equivalente o aceptar solo teléfono/email. Decide (ver `docs/PUBLICAR_ANDROID_IOS.md` sección 5).
- **UGC (1.2):** reportar, bloquear, moderación y contacto de soporte: están en la app.
- **Eliminación de cuenta (5.1.1v):** dentro de la app: sí.
- **Cifrado (export compliance):** solo HTTPS estándar → "usa cifrado exento".
- **Cuenta demo para revisión:** ver `store/listing.md` (notas del revisor) y la guía sección 6.

## Clasificación de contenido
Contenido generado por usuarios, sin violencia ni contenido adulto propio. Probable clasificación Everyone/12+ (Play) y 12+ o 17+ en Apple según su cuestionario por UGC sin filtrar: responde con honestidad.

## Capturas de pantalla
Solo hay una lista para usar: `store/play/screenshots/01-home.png` (portada real, 1080x1920). Las demás deben hacerse desde un móvil real con anuncios reales con buenas fotos: un anuncio, el chat con una oferta, buscar con filtros y el perfil. No pongas datos falsos ni capturas con fotos vacías. No muestres la pantalla de planes (no existe en la app).
Tamaños: Google Play entre 320 y 3840 px, relación máxima 2:1 (mín. 2 capturas); Apple exige 6,9" (1290x2796) y 6,5" (1284x2778).
