# App (Android/iOS): diseño propio, separado de la web

Decisión (2026-12-24): la app tiene un diseño distinto al de la web, basado en el prototipo "Gusto Mo · Opción B+".
La web (`/`) no se modifica. La app vive en `/app/*` (mismo proyecto, misma base de datos y cuentas, pantallas propias).

- CSS del prototipo, aislado bajo `.ga`: `src/app/app/app.css`. Las clases del prototipo no afectan a la web.
- Pantallas: `src/app/app/**`. Barra inferior: `AppNav.tsx`.
- Textos: `messages/ui/{tl,en,es}.json`, bloque `app`.

## Fases
1. HECHO: base `/app` (layout, barra inferior, Inicio con datos reales).
2. HECHO: Buscar (filtros), Anuncio (fotos, vendedor, chat, favorito, compartir, reportar), Tienda, Perfil del vendedor.

3. HECHO: Mensajes (bandeja con pestañas) y Chat (mensajes, fotos, ofertas, contraoferta, quedadas, marcar vendido, valorar).
4. HECHO: Publicar y editar anuncio, Mis anuncios, Yo (menú, idioma, cerrar sesión, borrar cuenta), Editar perfil, Favoritos, Notificaciones, Bloqueados.
5. HECHO: Mapa, Iniciar sesión (email, enlace, Google), configuración inicial, cambiar contraseña, intro. NativeBridge: en la app nativa vuelve a /app/*.
6. Cuando 2-5 estén completas: apuntar la envoltura a `https://gustomoph.com/app` (CAP_SERVER_URL), nueva versión (versionCode 2) y subirla al test cerrado.

Del prototipo NO se porta (no existe en el producto o choca con decisiones): entrada por teléfono/OTP, monedero, pedidos y pago en la app, entrega, planes en la app (HIDE_PLAN_PURCHASE_IN_APPS).
