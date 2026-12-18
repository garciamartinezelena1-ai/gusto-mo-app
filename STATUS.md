# Gusto Mo — estado del proyecto (Fase 1 + base de datos completa)

> Este documento dice qué es **real**, qué es **mock** y qué **falta**. No hay datos, pruebas ni socios inventados.

## Dónde estamos
La app está **completa en código** para lanzar la web: registro (móvil y email), vender, mis anuncios, buscar con filtros, chat, ofertas (caducan solas), meetup, reseñas, perfiles, favoritos, notificaciones, reportar/bloquear/moderar, planes (pagos cerrados), privacidad y términos reales, borrado de cuenta. Los proyectos Android e iOS están generados.
Lo que falta son cuentas, claves y decisiones tuyas y la **prueba contra un Supabase real y móviles reales** (nada se ha probado ahí todavía). Ver `docs/LANZAMIENTO.md`: es la lista ordenada para publicar.

## Real y verificado
| Área | Estado | Cómo se verificó |
|---|---|---|
| Esquema Postgres (5 migraciones) | Completo: perfiles, lugares PSGC, categorías, listings, fotos, favoritos, chat, ofertas, reseñas, reportes, bloqueos, notificaciones, tiendas, planes, pagos, créditos Boost, referidos, storage | Aplicado sin errores en PostgreSQL 16 limpio |
| RLS | **Activado en todas las tablas** (0 tablas sin RLS) | consulta a `pg_tables` |
| Pruebas de seguridad | 43 comprobaciones: un usuario no puede leer mensajes/ofertas/pagos/suscripciones de otro, no puede escribir pagos/suscripciones/créditos/admin, aceptar una oferta no marca vendido, solo el vendedor marca vendido, un artículo vendido no se puede contactar, bloqueos, límite de 7 listings del plan Free, reseñas solo del comprador real | `npm run test:db:local` (ver advertencia pgTAP abajo) |
| Lógica de negocio en SQL | create_offer, respond_to_offer (accept/decline/counter/cancel), mark_sold (nivel + 1er Boost gratis), meetups, Island Break, boost_with_credit, create_shop (solo Business), límites por plan + add-on | mismas 43 pruebas |
| App Next.js | Intro de 3 slides (dots, swipe, atrás), login con campo único teléfono/email + OTP 6 dígitos + Google, perfil inicial, selector de ubicación (24 municipios + 433 barangays de Palawan, buscador, GPS→pueblo más cercano **en el dispositivo**, texto libre), home, categorías (14 con colores), búsqueda básica, perfil propio con nivel de vendedor, cambio de idioma (Taglish/English/Español, banderas SVG), barra inferior flotante, back en todas las pantallas, sin emojis | `tsc`, `next lint`, `next build`, 34 pruebas Vitest, 4 pruebas Playwright |
| i18n | tl/en/es con paridad de claves verificada por test; 91 etiquetas de categorías/subcategorías traducidas desde el prototipo | Vitest |
| Funciones Edge | `checkout` (solo modo test; precio siempre leído de la BD) y `payments-webhook` (firma HMAC + reconsulta al proveedor + comparación de monto + `fulfil_payment` idempotente) | firma: Vitest. El resto: **no ejecutado** |

## Mock / no verificado
- **pgTAP real no se ejecutó aquí**: el entorno no tenía pgTAP y no pude instalarlo. Las pruebas están escritas con funciones pgTAP estándar (`plan/ok/is/finish`) y se ejecutaron con un *shim* mínimo local. El job `database` de CI corre `supabase test db` con pgTAP real: **hay que ver ese job en verde** antes de confiar en ellas.
- Migración de Storage (`0005`) y políticas de buckets: **no ejecutadas** (requiere Supabase real).
- Playwright corre con el endpoint OTP **mockeado**; no hay backend Supabase conectado en ningún test.
- Edge Functions: no desplegadas ni ejecutadas (Deno). El webhook de PayMongo **nunca habló con PayMongo**; el formato de firma debe revisarse contra su documentación vigente.
- Coordenadas de 6 municipios (Busuanga, Cuyo, Agutaya, Cagayancillo, Magsaysay, Kalayaan) son **aproximadas**. La lista de barangays viene del paquete comunitario npm `psgc@2.2.0` (no es la publicación oficial de la PSA): **hay que contrastarla con el PSGC oficial más reciente** antes de lanzar (`scripts/build-places.mjs`).
- Páginas de Privacidad y Términos: **solo marcador** con aviso DRAFT visible. Necesitan redacción/revisión legal (Ley de Privacidad de Datos RA 10173).
- Sell funciona (sin probar contra Supabase real). Inbox y chat: ver Fase 3.

## Cambios que hice sobre tus borradores SQL (revisa y confirma)
1. `role` fuera de `profiles` → tabla `admin_users` (evita auto-promoción a admin).
2. Plan `pro` → `plus` (tu brief dice Free/Plus/Business); `payment_type` añade `addon`.
3. `business_profiles` eliminado: `shops` es la única tabla de tienda.
4. `offers`: sin INSERT directo del cliente (el borrador permitía fijar `seller_id`, precio original y expiración). Todo pasa por `create_offer` / `respond_to_offer`.
5. `reviews`: solo el comprador que el vendedor marcó como `sold_to`, una vez por listing (el borrador permitía reseñar a cualquiera).
6. `reports`: "other" exige texto; un reporte abierto por usuario+objetivo.
7. `ad_campaigns`: el cliente no puede fijar precio/estado/fechas.
8. `listings.status = 'sold'` solo vía `mark_sold()`; `profiles.sold_count`, `notifications` (solo `read_at`) y créditos Boost solo escribibles por servidor.
9. Nuevos: `listing_addons`, `referrals`, `push_tokens`, `meetups`, `blocks`, `places`, `categories/subcategories`, `fulfil_payment()` (solo service role).

## Decisiones que necesito que confirmes (el brief pide preguntar antes)
1. **Capacitor carga la web desplegada** (`server.url` a Vercel) en vez de empaquetar una exportación estática. Ventaja: una sola base y actualizaciones sin pasar por las tiendas; riesgo: Apple exige valor nativo real (push, cámara, ubicación — ya previstos) y depende de conexión. ¿De acuerdo?
2. **`appId` = `com.gustomoph.app`** es un marcador; es permanente en las tiendas. ¿Cuál quieres?
3. **Referidos "₱50 por amigo"**: ¿cómo se cobra ese valor? (¿crédito para comprar Boost/planes? ¿retiro? ) Está la tabla `referrals`, falta la regla.
4. **Mapa**: Mapbox o Google Maps (el selector ya tiene "Marcar en el mapa" deshabilitado hasta tenerlo).
5. **Precios de anuncios** (₱1,500 / 800 / 600 por semana) vienen del prototipo; el brief no los menciona. ¿Se mantienen los anuncios?
6. **Reservas de 3 días** y **Island Break con descuento por compra de 2+** aparecen en el prototipo pero no en el brief: ¿entran en el MVP?

## Lo que necesito de ti (nunca pegues claves en el chat)
- **Ahora:** repositorio GitHub (para subir este código), proyecto Supabase (URL + anon key en `.env.local`/Vercel; service role solo en secretos), cuenta Vercel.
- **Para publicar:** Google Play Console (USD 25), Apple Developer (USD 99/año + Mac o servicio de build en la nube), clave de mapa, cuenta PayMongo/Xendit, proveedor de SMS (para OTP por teléfono; el email OTP funciona solo con SMTP de Supabase), proveedor de email, credenciales OAuth de Google.

## Registro con móvil y email (decidido)
Entrada con un único campo móvil/email + Google. Publicar exige móvil verificado (migración 0007 + pantalla en /sell).
Pruebas: 47 comprobaciones en el shim (43 + 4 nuevas), 34 Vitest, 4 Playwright. **No probado contra Supabase real ni con SMS reales.**
Ver `docs/CONFIGURACION.md` (pasos de Supabase y costes).

## Android e iPhone (proyectos nativos preparados, NO compilados)
`android/` e `ios/` generados con Capacitor 8; iconos y splash, permisos, deep link, firma de release, código nativo (cámara, galería, ubicación aproximada, push, Google por navegador del sistema), borrado de cuenta (función + pantalla + página pública), textos de ficha y gráficos de tienda en `store/`.
**No se pudo compilar ni probar aquí:** el entorno bloquea el Maven de Google (sin Android SDK) y no hay Xcode. Pasan tsc, lint, 34 Vitest y 4 Playwright; el resto es sin verificar.
Guía completa y lista de bloqueantes: `docs/PUBLICAR_ANDROID_IOS.md`. Comprobador: `npm run cap:doctor`.

## Caché (hecho y verificado con un servidor de datos simulado)
- Listado público (portada y categorías) para visitantes SIN sesión: caché de servidor de 60 s; se purga al publicar un anuncio (`/api/revalidate`, solo usuarios con sesión).
- Con sesión iniciada NUNCA se usa la caché compartida (los vendedores bloqueados deben seguir ocultos). Las búsquedas por texto tampoco se cachean.
- Fotos y avatares se suben con caché de 1 año (nombres únicos).
- Verificado: 5 visitas anónimas = 1 consulta; 3 con sesión = 3 consultas; purga sin sesión = 401; tras purga válida se vuelve a consultar. NO medido con tráfico real ni con Supabase real.
- Resistencia a fallos hecha: `/api/health` (503 si la base de datos no responde), pantallas de error y 404 traducidas, pantalla "sin conexión" de la app nativa con botón Reintentar, protección contra avalancha de consultas con caché fría, script de prueba de carga, guía `docs/OPERACION.md`.
- Prueba local (4 núcleos compartidos, base de datos simulada): anónimos ~700 visitas = 3 consultas; con sesión ~800 visitas = ~840 consultas. La velocidad está limitada por la CPU que renderiza, no por la base de datos.
- No hecho: caché de la página renderizada, caché en el móvil, modo sin conexión con datos, límites de uso por IP, prueba de carga en un entorno real, monitorización configurada (hay que crearla en UptimeRobot/Sentry con tu cuenta).

## Fase 3: chat, ofertas, meetups, vendido y reseñas (construida y probada contra un Supabase SIMULADO)
- Bandeja `/inbox` (función `my_inbox`, sin leer, último mensaje), chat `/chat/[id]`, botón "Contactar al vendedor" en cada ficha.
- Chat con tiempo real (con respaldo: tras cada acción se vuelve a leer, sondeo cada 12 s si el canal cae, y al volver a la app).
- Ofertas dentro del chat (arriba, "Hacer una oferta"): tarjetas con Aceptar / Rechazar / Contraofertar / Cancelar y estados PENDING, ACCEPTED, DECLINED, COUNTERED, EXPIRED, CANCELLED. **Aceptar nunca marca vendido**; solo el vendedor con "Marcar como vendido".
- Respuestas rápidas del brief (comprador: "Available pa po?", "Last price po?", "Pwede GCash?"; vendedor: "Available pa po", "Fixed price na po"). Meetup con su propio botón (lugar + fecha futura).
- Marcar vendido: celebración y crédito de Boost en la primera venta; el chat se cierra. Aviso de reseña al comprador poco después (1-5 estrellas + texto).
- Pruebas: 13 de lógica (Vitest), 15 de base de datos nuevas (chat, bandeja, meetups, bloqueo tras vendido), y 1 prueba de navegador con DOS personas (comprador y vendedor) que recorre todo el flujo. Comprobado que la prueba falla si se rompe la regla "aceptar no vende".
- **NO verificado:** contra un Supabase real (el servidor simulado `e2e/fake-supabase.mjs` no es Supabase), tiempo real real, notificaciones push al recibir mensajes, ni en móviles.
- Falta de esta fase: reportar/bloquear desde el chat (Fase 4), caducidad automática de ofertas (tarea programada que llame a `expire_offers`), y reservas.

## Fase 4: reportar, bloquear y moderar (construida y probada contra un Supabase SIMULADO)
- Reportar un anuncio o a un usuario desde la ficha y desde el chat. Motivos del brief: scam, fake, inappropriate, prohibited, spam, other; "other" abre un cuadro de texto obligatorio que llega a moderación. Un reporte abierto por persona y objetivo; no se puede reportar lo propio ni algo inexistente.
- Bloquear/desbloquear desde el chat y la ficha; lista en Yo > Usuarios bloqueados. Funciona igual para compradores y vendedores y oculta en ambos sentidos.
- Panel `/admin` (solo administradores; los demás ven 404): cola de reportes con texto, vendedor, cuántos reportes abiertos hay sobre lo mismo, y acciones Descartar / Quitar anuncio / Marcar anuncio / Expulsar usuario (quita todos sus anuncios y le impide publicar, escribir o contactar). Las acciones solo se ejecutan en el servidor tras comprobar que eres admin.
- Aviso de artículos prohibidos en el formulario de vender (fauna protegida, corales y conchas, armas, drogas, falsificaciones).
- Corregido por esta fase: los paneles inferiores abiertos desde la barra superior salían mal colocados; ahora se dibujan en la raíz de la página.
- Pruebas nuevas: 24 de base de datos (validación de reportes, permisos de moderación, expulsión, bloqueo en ambos sentidos, un usuario no puede quitarse su expulsión), 5 de lógica y 1 prueba de navegador con tres personas (comprador, vendedor, admin).
- **NO verificado:** con Supabase real; quién modera y en cuánto tiempo (decisión tuya); notificar al usuario reportado o al reportante; apelaciones.

## Mis anuncios (construido y probado contra un Supabase SIMULADO)
- Yo > **Mis anuncios** (`/me/listings`): pestañas Activos (disponibles + reservados) / En pausa / Vendidos, contador "X de Y anuncios activos" según tu plan y aviso al llegar al límite.
- Por anuncio: Editar, Pausar / Activar, Marcar reservado / volver a disponible, Marcar vendido (eliges al comprador entre tus chats, o "vendido fuera de Gusto Mo") y Eliminar (con confirmación; cancela ofertas pendientes y cierra el anuncio). Los vendidos quedan cerrados: no se editan, ni pausan ni borran.
- Editar (`/listing/[id]/edit`): mismo formulario que vender; quitar y añadir fotos, cambiar precio, lugar, etc. Solo el dueño y solo anuncios abiertos.
- Precio anterior tachado: lo calcula la base de datos al BAJAR el precio (el cliente no puede inventarlo); al subirlo desaparece.
- Reactivar un anuncio con el plan lleno da el mensaje de límite (lo impone la base de datos, no solo la pantalla).
- Pruebas: 15 de base de datos (pausa, historial de precio, permisos, vendidos cerrados, eliminar, límite al reactivar), 5 de lógica y 1 de navegador (límite, pausar, reservar, vendido, eliminar, editar con precio anterior).
- **NO verificado:** con Supabase real, subida/borrado real de fotos al editar, en móviles. Las 15 pruebas de base de datos pasaron antes de escribir la pantalla; no cambiaron después.

## Perfil (construido y probado contra un Supabase SIMULADO)
- Perfil público `/u/[id]`: nombre, nivel, vendidos, miembro desde, valoración media solo con reseñas reales (sin reseñas: "Aún no hay valoraciones"), sobre mí, anuncios activos y reseñas. Se llega desde el vendedor en cada ficha. Un usuario bloqueado ve 404 (lo oculta la base de datos).
- Editar perfil `/me/edit` (nombre y "sobre ti"); Yo > Mi perfil público y Favoritos (`/me/favorites`).
- Sin cambios de base de datos: usa las reglas que ya existían (perfiles legibles, reseñas públicas, favoritos propios).
- **Pendiente / no hecho:** foto de perfil, "seguidos" (depende de tiendas), logros más allá de los niveles. **NO verificado** con Supabase real.

## Búsqueda con filtros (construida; probada contra un Supabase SIMULADO)
- `/search`: texto + categoría + subcategoría, rango de precio (₱), estado (nuevo / como nuevo / usado), lugar (El Nido o Port Barton) y orden (más recientes / precio menor / precio mayor). Botón "Filtros" con contador; "Quitar filtros" conserva texto y categoría.
- Todo viaja en la URL (se puede compartir y funciona el botón atrás). Valores raros se ignoran; un rango invertido se corrige; subcategoría solo si pertenece a la categoría.
- Las búsquedas con texto o filtros nunca usan la caché compartida; la portada y las categorías simples siguen cacheadas.
- Nota: "Port Barton" filtra por el municipio de San Vicente (Port Barton es un barrio suyo), así que incluye otros barrios de San Vicente.
- **NO verificado:** que PostgREST de un Supabase real devuelva exactamente lo esperado con el filtro de lugar (`!inner`); el servidor simulado no filtra de verdad. Pendiente: filtrar por barrio, búsqueda tolerante a faltas, y "cerca de ti".

## Notificaciones (pantalla probada con servidor SIMULADO; envío al móvil SIN probar)
- `/notifications`: lista (más nuevas primero), punto de no leídas, "Marcar todo como leído", al tocar se marca leída y abre la pantalla correspondiente. Solo se siguen enlaces internos de la app. Yo > Notificaciones muestra el número de no leídas. Los avisos los crea la base de datos (mensajes, ofertas, contraofertas, vendido, meetup).
- `send-push` (función de Edge): envía el aviso a los dispositivos del usuario con Firebase en su idioma, prioridad alta para ofertas, y borra tokens muertos. Pasos en docs/CONFIGURACION.md.
- Pruebas: 5 de lógica nuevas (títulos, enlaces seguros, tokens muertos) y 1 de navegador. **NO verificado:** nada de Firebase ni de recibir un aviso en un móvil real; requiere tu proyecto de Firebase.
- Pendiente: contador en la barra inferior, ofertas que caducan solas (punto 5).

## Ofertas que caducan (probado en Postgres local)
- `expire_offers()` marca como caducadas las ofertas pendientes pasadas de 48 h y avisa SOLO a quien la hizo (nuevo tipo `offer_expired`, con texto en los 3 idiomas y en los avisos push). Se programa cada 10 min con pg_cron (migración 0011; si la extensión no existe, la migración no falla y docs/OPERACION.md dice cómo hacerlo a mano).
- Antes ya: la app muestra caducada una oferta vencida y la base de datos rechaza contestarla.
- Pruebas: 9 de base de datos nuevas (nada caduca antes de tiempo, solo la vencida, repetir no cambia nada, un solo aviso al comprador, ninguno al vendedor, los clientes no pueden ejecutar el trabajo).
- **NO verificado:** que pg_cron esté activo en tu Supabase real (comprobación en docs/OPERACION.md).

## Revisión de seguridad (probada en Postgres local con ataques)
Encontrado y corregido (migración 0012 + app):
1. **Cualquiera podía averiguar quién ha bloqueado a quién** llamando a `blocked_between` con cualquier pareja de ids. Ahora solo responde a una de las dos personas.
2. **Permisos de tabla demasiado amplios** (los de Supabase por defecto): se quitan TRUNCATE/REFERENCES/TRIGGER a todos, escritura a visitantes anónimos (salvo la lista de espera), y todo acceso a `admin_users`; los clientes ya no pueden insertar ni borrar notificaciones.
3. **Fotos**: se podía asociar a tu anuncio una foto de otra carpeta o añadir fotos a un anuncio vendido. Ahora solo dentro de `{tu id}/{id del anuncio}/` y mientras el anuncio sea editable.
4. **Avisos push al móvil equivocado**: tras cerrar sesión o cambiar de cuenta en el mismo teléfono, el dueño anterior seguía recibiendo avisos. Ahora el teléfono pasa a quien inicia sesión (`claim_push_token`) y al cerrar sesión se borra su token.
5. **/api/revalidate** podía usarse para vaciar la caché sin parar: ahora 1 vez cada 10 s por persona y 1 cada 2 s en total.
6. Cabeceras: añadidos HSTS, COOP y una política que impide meter la web en marcos y secuestrar formularios. **Falta** una política completa de scripts (CSP con nonce): lo dejé fuera porque puede romper la app sin pruebas en navegadores reales.
- Pruebas: 19 de base de datos de ataques (anónimo, atacante con sesión, fotos, teléfono que cambia de manos); comprobado que 10 de ellas FALLAN sin la migración 0012. La prueba 01 se ajustó (leer `admin_users` ahora da error de permiso en vez de 0 filas).
- **No revisado / no verificable aquí:** las políticas de Storage contra un Supabase real (la migración 0005 no corre en el Postgres local), los límites de SMS/OTP de Supabase Auth (actívalos: Authentication > Rate limits), CAPTCHA en el registro, y pentest externo antes de cobrar pagos.

## Repaso final de cabos sueltos
- Privacidad y Términos: ya no son un aviso de "borrador": texto real en 3 idiomas que describe lo que la app hace (revísalo con un abogado; edad mínima puesta a 18, decisión tuya).
- Dependencias: `next-intl` actualizado de 3 a 4 (arregla una redirección abierta); quedan 2 avisos de `postcss` dentro de `next` (solo afecta al compilar CSS propio; se arreglan al pasar a Next 16, que no he hecho sin probarlo).
- Fechas con zona horaria fija (Asia/Manila) para que servidor y móvil coincidan; arreglado un error de formato en las horas relativas de las notificaciones.
- Página de Planes (`/plans`): lee los planes de la base de datos; con los pagos cerrados dice claramente que no se cobró nada.
- Guía única de lanzamiento: `docs/LANZAMIENTO.md`.

## Versión web de escritorio
- Desde 900 px de ancho: navegación arriba (Inicio, Buscar, Chat, Yo y el botón +) en lugar de la barra flotante del móvil, y catálogo en 4 columnas en Inicio, Buscar, Perfil público y Favoritos (ancho máximo 1120 px). El resto de pantallas (vender, chat, ajustes, textos legales) siguen en columna estrecha, que es lo cómodo para formularios.
- La app ya es la misma en móvil, navegador y "Añadir a pantalla de inicio" (PWA con iconos PNG). Es una sola base de código: lo que cambies sirve para todas.
- Pendiente: diseño de escritorio específico para el chat (lista + conversación a la vez) y para Mis anuncios (tabla). No lo hice sin ver tu prototipo.

## Hoja de ruta restante
2. Vender (fotos, formulario, edición, lotes), página de producto, favoritos, perfil público, filtros completos.
3. Chat en tiempo real, tarjetas de oferta, meetup, marcar vendido, reseñas, celebración del 1er sale.
4. Reportar/bloquear (UI), cola de moderación admin, push con Capacitor.
5. Tiendas, seguir, mapa real y panel "Cerca de ti".
6. Planes/Boost/referidos en modo test → proveedor real + webhooks.
7. Release: Privacidad/Términos reales, assets de tienda, builds Android/iOS, Playwright + pgTAP en verde.
