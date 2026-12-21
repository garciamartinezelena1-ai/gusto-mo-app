# Publicar Gusto Mo en Android (Google Play) y iPhone (App Store)

Este documento es la guía completa. Estado real al escribirlo: **los proyectos nativos están generados y configurados, pero la app todavía no está lista para enviarla a las tiendas** (ver sección 1). Nada de lo nativo se ha compilado ni probado en un móvil: en el entorno donde se preparó no hay Android SDK ni Xcode.

---

## 1. Qué está listo y qué falta (leer primero)

### Listo en esta carpeta
- Proyecto Android (`android/`) y proyecto iOS (`ios/`) generados con Capacitor 8, con el id `com.gustomoph.app` (provisional).
- Iconos y pantallas de carga en todos los tamaños (Android adaptativo, iOS, modo oscuro).
- Permisos y textos: cámara, galería, ubicación aproximada, notificaciones, enlace de retorno `com.gustomoph.app://auth/callback`.
- Código nativo en la app: cámara y galería para las fotos de los anuncios, ubicación aproximada reducida al pueblo en el dispositivo, registro de notificaciones push, inicio de sesión con Google por el navegador del sistema.
- Borrado de cuenta dentro de la app (`Ajustes > Eliminar mi cuenta`) y página pública `/account-deletion`.
- Firma de la versión de Android preparada (lee `android/keystore.properties`, que nunca se sube).
- Comprobador: `npm run cap:doctor` te dice qué falta.

### Falta para poder enviar a las tiendas (bloqueantes)
| Falta | Por qué bloquea |
|---|---|
| **Desplegar la web** (Vercel) con Supabase conectado | La app nativa carga esa web. Sin URL, la app muestra una pantalla vacía. |
| ~~Chat y ofertas~~ | **Construido** (chat, ofertas, meetup, reseñas, caducidad). Falta probarlo con Supabase real. |
| ~~Reportar y bloquear + moderación (Fase 4)~~ | **Construido** (reportar anuncio/usuario, bloquear, panel de moderación, expulsar). Falta probarlo con Supabase real y decidir quién modera. |
| **Política de privacidad y términos** | Ya hay texto real en `/privacy` y `/terms`; falta que lo revise un abogado filipino. |
| **Cuenta de prueba para los revisores** | Ver sección 6. |
| **Decisión de `appId`** | Es permanente una vez subido. |
| **Servidor de notificaciones** | La función `send-push` está escrita; falta Firebase y probarla (ver `docs/CONFIGURACION.md`). |
| **Firebase, Google Play y Apple Developer** | Cuentas tuyas. |
| **Revisar "Sign in with Apple"** (sección 5) | Apple puede exigirlo al ofrecer Google. |

No tiene sentido enviar antes de que esto esté hecho: las dos tiendas rechazan apps incompletas y cada rechazo retrasa semanas.

---

## 2. Preparar el entorno (una vez)

1. **Web desplegada**: sube el código a GitHub, impórtalo en Vercel, añade las variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Anota la URL (ej. `https://app.gustomo.com`).
2. **Supabase**: aplica las migraciones (`supabase db push`), configura Auth según `docs/CONFIGURACION.md`, añade `com.gustomoph.app://auth/callback` en *Authentication > URL Configuration > Redirect URLs*, y despliega las funciones (`supabase functions deploy delete-account`).
3. **Firebase** (gratis): crea un proyecto en console.firebase.google.com y añade una app Android con el id `com.gustomoph.app`. Descarga `google-services.json` y colócalo en `android/app/google-services.json` (no se sube a GitHub).
4. En tu ordenador: Node 20+, y `npm install`.

Después de cualquier cambio de configuración nativa:

```bash
CAP_SERVER_URL=https://TU-DOMINIO npm run cap:sync
npm run cap:doctor
```

`CAP_SERVER_URL` debe ser `https://`. Si cambias de dominio, repite el `cap:sync` y publica una nueva versión.

---

## 3. Android (Google Play)

### 3.1 Compilar
1. Instala **Android Studio** (gratis, Windows/Mac/Linux). Abre la carpeta `android/`.
2. Deja que descargue el SDK y sincronice Gradle (la primera vez tarda).
3. Prueba en un móvil real (activa *Opciones de desarrollador > Depuración USB*) o en un emulador: *Run*.

### 3.2 Firmar (una sola vez, y guarda el archivo)
```bash
keytool -genkey -v -keystore gustomo-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias gustomo
```
Crea `android/keystore.properties` (no se sube a GitHub):
```
storeFile=/ruta/completa/gustomo-upload.jks
storePassword=TU_CLAVE
keyAlias=gustomo
keyPassword=TU_CLAVE
```
**Guarda `gustomo-upload.jks` y las claves en dos sitios seguros.** Con Play App Signing, si pierdes la clave de subida se puede restablecer, pero es un trámite largo.

### 3.3 Generar el paquete
En Android Studio: *Build > Generate Signed App Bundle > Android App Bundle*, o por terminal en `android/`:
```bash
./gradlew bundleRelease
```
Resultado: `android/app/build/outputs/bundle/release/app-release.aab`. Google Play pide **AAB**, no APK.

Antes de cada subida nueva, aumenta `versionCode` en `android/app/build.gradle` (1, 2, 3…).

### 3.4 Google Play Console (play.google.com/console)
1. Crea la cuenta de desarrollador (**25 USD, una vez**) y verifica tu identidad.
2. *Crear app*: nombre **Gusto Mo**, idioma por defecto inglés, tipo *App*, gratuita.
3. Rellena el contenido de la app:
   - **Política de privacidad**: URL pública (la de tu dominio, `/privacy`, con texto real).
   - **Acceso a la app**: cuenta de prueba (sección 6).
   - **Anuncios**: no (salvo que los actives).
   - **Clasificación de contenido**: cuestionario. Es una app con contenido generado por usuarios.
   - **Seguridad de los datos** (tabla de abajo).
   - **Eliminar cuenta**: URL `https://TU-DOMINIO/account-deletion` y marca que se puede dentro de la app.
4. **Ficha**: textos en `store/listing.md`, icono `store/play/icon-512.png`, gráfico de funciones `store/play/feature-graphic-1024x500.png`, capturas de pantalla (2 a 8, ver 3.6).
5. **Pruebas cerradas**: las cuentas personales nuevas deben tener **12 testers durante 14 días seguidos** antes de pedir producción (según Google a fecha de esta guía; compruébalo al crear la cuenta). Las cuentas de organización no la necesitan, pero piden número D-U-N-S.
6. Sube el `.aab` a *Pruebas cerradas*, invita a los testers por email, y pasados los 14 días solicita acceso a producción.

### 3.5 Datos para el formulario "Seguridad de los datos"
| Dato | Se recoge | Para qué | Compartido |
|---|---|---|---|
| Correo electrónico | Sí | Cuenta y códigos de acceso | No (solo proveedores que lo procesan) |
| Número de teléfono | No (la verificación es por email confirmado) | — | — |
| Nombre | Sí | Perfil público | Visible para otros usuarios |
| Ubicación aproximada | Solo el pueblo elegido | Mostrar anuncios cercanos | Visible: pueblo |
| Fotos | Sí | Anuncios y avatar | Públicas |
| Mensajes | Sí | Chat | Solo entre participantes |
| ID de usuario y token de notificaciones | Sí | Funcionamiento y avisos | No |
| Compras / pagos | Solo cuando se activen | Planes y Boost | Proveedor de pagos |

Cifrado en tránsito: sí. Se puede pedir el borrado: sí. No se venden datos. Revisa todo con tu abogado antes de enviarlo.

### 3.6 Capturas
Se hacen con la app funcionando con datos reales (no antes). Tamaño recomendado 1080×1920. Las capturas del prototipo con datos de ejemplo **no sirven** y pueden provocar rechazo.

---

## 4. iPhone (App Store)

### 4.1 Lo que necesitas
- **Apple Developer Program**: 99 USD al año, developer.apple.com/programs.
- **Un Mac con Xcode**, o un servicio de compilación en la nube (Codemagic, Xcode Cloud, o alquilar un Mac). No se puede compilar iOS desde Windows o Linux.

### 4.2 Preparar en Xcode
1. En un Mac: `npm install`, `CAP_SERVER_URL=https://TU-DOMINIO npm run cap:sync`, `npm run cap:ios` (abre `ios/App/App.xcodeproj`).
2. Target **App > Signing & Capabilities**: elige tu *Team* y marca *Automatically manage signing*.
3. **+ Capability > Push Notifications** (obligatorio para los avisos). Capacidad *Background Modes > Remote notifications* ya declarada en `Info.plist`.
4. Confirma el *Bundle Identifier* (`com.gustomoph.app` provisional).
5. **Notificaciones**: en developer.apple.com > *Keys* crea una clave APNs (`.p8`) y súbela en Firebase > *Project settings > Cloud Messaging > Apple app configuration*. No subas el `.p8` a GitHub.

### 4.3 Subir a TestFlight
1. *Product > Archive* (con destino *Any iOS Device*). Antes, sube *Build* (`CURRENT_PROJECT_VERSION`) en cada envío.
2. *Distribute App > App Store Connect > Upload*.
3. En **appstoreconnect.apple.com** crea la app (*My Apps > +*) con el mismo Bundle ID, y prueba con *TestFlight*.

### 4.4 Ficha y revisión
- Textos en `store/listing.md`, icono `store/apple/icon-1024.png` (sin transparencia).
- Capturas obligatorias: iPhone 6,9" (1320×2868) y 6,5" (1284×2778 o 1242×2688). Con datos reales.
- **Etiquetas de privacidad ("App Privacy")**: mismas categorías que la tabla 3.5.
- URL de política de privacidad y de soporte (con email real).
- *Notas para el revisor* y cuenta de prueba (sección 6).

---

## 5. Normas de Apple que afectan a Gusto Mo (y qué hacer)
| Norma | Qué dice | Estado |
|---|---|---|
| **4.2 Funcionalidad mínima** | Una web envuelta sin valor propio se rechaza. | Mitigado con cámara, ubicación y notificaciones nativas. Deben verse en la revisión. |
| **4.8 Inicio de sesión** | Si ofreces Google, debes ofrecer también otra opción que limite datos y permita ocultar el correo (normalmente *Sign in with Apple*). | **Sin resolver.** Recomendado añadir Sign in with Apple antes de enviar. El acceso con email/teléfono podría contar, pero decide Apple. |
| **1.2 Contenido de usuarios** | Filtro, reportar, bloquear, términos y contacto visible. | Reportar, bloquear, moderación y aviso de artículos prohibidos: **hechos**. Faltan los términos reales (con tolerancia cero a contenido ofensivo), el correo de soporte visible (`NEXT_PUBLIC_SUPPORT_EMAIL`) y un compromiso de respuesta a los reportes. |
| **5.1.1(v) Borrado de cuenta** | Debe poder hacerse dentro de la app. | Hecho (`Eliminar mi cuenta`). Probar con una cuenta real. |
| **3.1.1 Pagos** | Bienes digitales dentro de la app deben usar la compra integrada de Apple. | **Importante:** los planes y Boost son servicios digitales; si se cobran con PayMongo dentro de la app iOS, Apple puede exigir su sistema (con comisión). Decídelo antes de activar pagos en iOS. |

---

## 6. Cuenta de prueba para los revisores
Los revisores no pueden recibir SMS. En Supabase: *Authentication > Providers > Phone > Test Phone Numbers and OTPs*. Crea un número de prueba con un código fijo y escríbelo en las *Notas para el revisor* (Apple) y en *Acceso a la app* (Google). Haz lo mismo con un email de prueba si usas otro método.

---

## 7. Orden recomendado
1. Construir las fases pendientes (chat, ofertas, reportes, moderación).
2. Textos legales reales.
3. Desplegar web + Supabase; `npm run cap:doctor` sin elementos en rojo.
4. Android: compilar, probar en un móvil, pruebas cerradas (14 días).
5. iPhone: TestFlight, luego revisión.
6. Cobros reales al final.

## 8. Cosas que NO debes hacer
- Subir a GitHub: `keystore.properties`, `*.jks`, `google-services.json`, `*.p8`, `.env.local`. Ya están en `.gitignore`.
- Cambiar el `appId` después de publicar.
- Usar capturas del prototipo con datos de ejemplo en las tiendas.

## Compilar Android sin Android Studio (GitHub Actions)
1. GitHub > repositorio gusto-mo-app > pestaña Actions > "Android build" > Run workflow.
2. Al terminar (unos 5 min), abre la ejecución y descarga **gustomo-debug-apk** (se instala en un móvil Android para probar).
3. Para el archivo de Google Play (.aab) hacen falta 4 secretos en Settings > Secrets and variables > Actions: ANDROID_KEYSTORE_B64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD (la clave de firma; guárdala en lugar seguro, perderla bloquea las actualizaciones).
