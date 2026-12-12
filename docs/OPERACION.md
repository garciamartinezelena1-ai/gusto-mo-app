# Operación: avisos de caída, carga y recuperación

Qué está hecho en el código y qué debes configurar tú. Las cifras de límites de cada plan cambian: confírmalas en el panel de cada servicio.

## Lo que ya hace la app
| Pieza | Qué hace |
|---|---|
| `/api/health` | Hace una consulta mínima a la base de datos con límite de 3 s. Responde `200 {"ok":true}` o `503 {"ok":false}`. No revela datos internos. |
| Pantalla de error (`error.tsx`) | Si falla una página, muestra un mensaje amable con "Reintentar" en el idioma del usuario, sin detalles técnicos. |
| Pantalla de último recurso (`global-error.tsx`) | Si falla incluso el diseño base: mensaje en inglés, tagalo y español. |
| Página 404 | Mensaje claro y botón a Inicio. |
| App Android/iPhone sin conexión | `cap-www/error.html` con botón "Reintentar" hacia tu servidor (se genera con `npm run cap:sync`). |
| Caché del listado público | 60 s para visitantes sin sesión, con purga al publicar. Reduce las consultas a la base de datos. |
| Prueba de carga | `node scripts/loadtest.mjs https://tu-staging 15 50` |

## Configurar los avisos de caída (10 minutos, gratis)
1. Crea cuenta en **UptimeRobot** (o Better Stack).
2. *Add monitor* tipo **HTTP(s)**, URL `https://TU-DOMINIO/api/health`, intervalo de 5 minutos.
3. Activa la palabra clave: debe contener `"ok":true`.
4. Añade tu email y, si quieres, el móvil (notificación push) como contacto de aviso.
5. Crea un segundo monitor para la portada `https://TU-DOMINIO/`.

## Si algo se cae
| Síntoma | Qué mirar y hacer |
|---|---|
| Web no abre, `/api/health` 503 | Mira status.supabase.com y vercel-status.com. Si es de Supabase, espera y comunica en tus redes. Si es de Vercel, igual. |
| Web abre pero sin datos | Supabase > *Reports* y *Logs*. Comprueba si la base de datos está al límite de CPU o conexiones. |
| Lentitud con mucha gente | Supabase > *Database > Query Performance* (consultas lentas). Si es carga real, sube el tamaño del servidor de base de datos (Settings > Compute). |
| Una actualización rompió algo | Vercel > *Deployments*: abre la versión anterior que funcionaba y usa **Promote / Instant Rollback**. |
| No llegan códigos de acceso | Comprueba el proveedor de SMS y de correo. Mientras tanto, la otra vía sigue funcionando. |
| Datos borrados o dañados | Supabase > *Database > Backups* (copias diarias en el plan Pro; la restauración a un minuto exacto es un complemento aparte: verifica coste y disponibilidad). |

## Antes de abrir al público
- [ ] Monitores de UptimeRobot activos y probados (apaga algo a propósito y comprueba que llega el aviso).
- [ ] Hacer una **restauración de prueba** de una copia de seguridad en un proyecto aparte.
- [ ] Prueba de carga contra un entorno de pruebas, no contra producción en hora punta.
- [ ] Tope de gasto de Supabase activado y alertas de coste en Vercel.
- [ ] Sentry (o similar) para ver los errores de los usuarios.
- [ ] Texto preparado para avisar de una caída en tus redes.

## Resultados de la prueba local (para orientarse, no son datos reales)
Entorno: portátil con 4 núcleos compartidos, base de datos simulada con 40 ms de latencia, 40 conexiones durante 8 s.
| Camino | Peticiones/s | Consultas a la base de datos |
|---|---|---|
| Visitante sin sesión (caché) | ~90-110 | **3 consultas para ~700 visitas** |
| Con sesión (consulta en directo) | ~100 | ~840 consultas para ~800 visitas |

Lectura honesta: la caché evita casi todas las consultas a la base de datos, pero la velocidad aquí la limita la CPU que genera cada página, no la base de datos. En producción Vercel reparte las visitas entre varios servidores. Un siguiente paso, si hace falta, es cachear también la página ya generada para visitantes anónimos.

## Ofertas que caducan solas
Una oferta sin respuesta caduca a las 48 h. La app ya la muestra como caducada y la base de datos rechaza contestarla; además la función `expire_offers()` la marca como caducada y avisa a quien la hizo. La migración 0011 la programa cada 10 minutos con pg_cron.
- Comprueba que está activa: en Supabase > SQL Editor ejecuta `select jobname, schedule, active from cron.job;` (debe salir `expire-offers`).
- Si no sale (la extensión pg_cron no estaba activada): Database > Extensions > activa `pg_cron` y ejecuta `select cron.schedule('expire-offers', '*/10 * * * *', 'select public.expire_offers()');`.
