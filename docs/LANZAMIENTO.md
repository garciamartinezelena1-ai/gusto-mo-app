# Lanzar Gusto Mo: lista final, en orden

Estado del código: todas las pantallas del brief que se pueden construir sin cuentas externas están hechas (ver `STATUS.md`).
Lo que queda son **cuentas, claves y decisiones que solo puedes hacer tú**. Ordenado de lo que desbloquea más a lo que desbloquea menos.

## A. Web en vivo (la vía más rápida: 1 tarde)
| # | Qué | Quién | Detalle |
|---|---|---|---|
| 1 | ✅ HECHO · Proyecto Supabase `gusto-mo` (ref `lhmryexyeocupiplugrk`, Singapur) en la organización GUSTO M | Hecho | supabase.com > New project. Región cercana (Singapur o Tokio). Guarda la contraseña de la base de datos en un gestor, no en el chat. |
| 2 | ✅ HECHO · 14 migraciones + datos iniciales aplicados (457 lugares, 14 categorías, 78 subcategorías) | Hecho | Orden: `supabase/migrations/*.sql` y luego `supabase/seed.sql`. |
| 3 | Authentication > Providers: activar **Teléfono** (con proveedor SMS) y **Email** | Tú | Ver `docs/CONFIGURACION.md`. Activa también los límites de intentos y el captcha (Authentication > Rate limits / Attack protection). |
| 4 | Crear repo **`gusto-mo-app`** en GitHub y subir esta carpeta | Tú | Es el código de la app. No subas `.env.local` ni claves. |
| 5 | **Vercel**: importar el repo y poner las variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPPORT_EMAIL` | Tú | La anon key es pública por diseño. NUNCA pongas la `service_role` en Vercel. |
| 6 | Dominio propio (opcional) | Tú | En Vercel > Domains. |
| 7 | Prueba de humo con 2 móviles reales | Tú + yo guiando | Registro por SMS y por email, publicar con fotos, chat, oferta, vendido, reseña, reportar. |
| 8 | Desplegar las funciones: `delete-account` (obligatoria para las tiendas) y, si quieres avisos al móvil, `send-push` | Yo o tú | `supabase functions deploy delete-account`. |
| 9 | Texto legal: **leer** Privacidad y Términos (`/privacy`, `/terms`), ajustar y que los revise un abogado filipino | Tú | Describen lo que la app hace de verdad, pero no sustituyen a un abogado. Decide también la edad mínima (puse 18). |
| 10 | Un administrador | Tú | Inserta tu usuario en `admin_users` desde el SQL Editor (ver `docs/OPERACION.md`). Decide quién modera. |

Con A hecho, la gente ya puede usar Gusto Mo desde el navegador y "Añadir a pantalla de inicio".

## B. Android (Google Play)
1. Cuenta de desarrollador de Google Play (pago único, comprobar el precio actual) y, si es cuenta personal nueva, **prueba cerrada con 12 testers durante 14 días** antes de publicar.
2. Decidir el **appId definitivo** (hoy `com.gustomoph.app`, provisional y permanente una vez subido).
3. Firebase: proyecto + `google-services.json` en `android/app/` (para push).
4. Compilar en tu ordenador con Android Studio (aquí no hay Android SDK): pasos en `docs/PUBLICAR_ANDROID_IOS.md`.
5. Ficha de la tienda: textos y capturas en `store/`. Cuenta de prueba para los revisores (sección 6 de esa guía).

## C. iPhone (App Store)
Cuenta Apple Developer (de pago anual), un Mac con Xcode, clave APNs en Firebase, y revisar la sección 5 de la guía sobre "Sign in with Apple". Apple suele tardar más en revisar; cuenta con rechazos de la primera vez.

## D. Decisiones pendientes (no bloquean A)
Referidos (cuánto y cómo se paga), mapa (proveedor), anuncios, reservas / Island Break, moderación, y cuándo abrir pagos (hoy cerrados: `PAYMENTS_MODE` sin definir).

## Qué NO está probado (sé honesto con tus primeros usuarios)
Todo se probó contra Postgres local y un servidor simulado. Nada contra un Supabase real, SMS reales, notificaciones en móvil real ni dispositivos Android/iPhone. El punto 7 de A es precisamente esa prueba: reserva tiempo para corregir lo que salga.
