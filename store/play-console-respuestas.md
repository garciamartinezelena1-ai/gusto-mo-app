# Respuestas para Play Console (Gusto Mo)

Todo lo de aquí es lo que la app hace HOY. Si cambias algo, cambia aquí y en Play Console.

## 1. Política de privacidad
https://gustomoph.com/privacy

## 2. App access (acceso a la app)
Elige "All or some functionality is restricted". Añade una cuenta de prueba (email y contraseña de una cuenta creada por ti, no la tuya) y pega estas instrucciones:

```
Gusto Mo is a local classifieds marketplace for El Nido and Port Barton (Palawan, Philippines).
Sign in with the email and password above (a dedicated review account, already set up).
Things to try: browse and search listings, open a listing, contact the seller (chat), post an item with a photo,
report or block a user, open the map, and Profile > Delete my account (account deletion works inside the app).
Paid seller plans are not sold inside the Android app. Browsing and chatting do not need any payment.
Reviewers may also sign in with Google.
```

## 3. Ads
No, the app does not contain ads.

## 4. Content rating (cuestionario IARC)
- Email de contacto: soporte@gustomoph.com
- Categoría: la que mejor encaje con "Social / comunicación" o "Utility, Productivity, Communication or other" (marketplace con contenido de usuarios).
- Violencia: No. Sexualidad o desnudos: No. Lenguaje soez: No. Drogas, alcohol, tabaco: No. Juego de azar: No.
- ¿Los usuarios pueden interactuar o intercambiar contenido? **Sí** (chat y anuncios con fotos). Tiene reportar, bloquear y moderación.
- ¿Comparte la ubicación del usuario con otros? **No** (solo se muestra el municipio, nunca coordenadas).
- ¿Compras digitales dentro de la app? **No**.
- Responde con honestidad. Resultado esperable: 12+ o equivalente por contenido de usuarios.

## 5. Target audience
- Franja: **18 and over** únicamente.
- ¿Atrae a niños? No.

## 6. Data safety (seguridad de los datos)
- ¿Recoge o comparte datos? **Sí, recoge. No comparte con terceros** (los proveedores que procesan datos para dar el servicio no cuentan como compartir).
- ¿Cifrado en tránsito? **Sí** (HTTPS).
- ¿El usuario puede pedir que se borren? **Sí**. URL: https://gustomoph.com/account-deletion y dentro de la app (Perfil > Eliminar mi cuenta).

| Dato | Recogido | Para qué | Opcional |
|---|---|---|---|
| Email | Sí | Cuenta, funcionamiento de la app | No (obligatorio) |
| Nombre (nombre público) | Sí | Funcionamiento de la app | No |
| Fotos | Sí | Anuncios, foto de perfil y chat | Sí |
| Mensajes (chat) | Sí | Funcionamiento de la app | Sí |
| Contenido del usuario (anuncios, reseñas, reportes) | Sí | Funcionamiento de la app | Sí |
| Ubicación aproximada / precisa | **No** (el municipio se calcula en el móvil, las coordenadas no se envían) | - | - |
| Teléfono | **No** | - | - |
| Datos financieros | **No** (los pagos de planes son manuales y fuera de la app) | - | - |
| Identificadores de dispositivo (token de notificaciones) | Declarar solo cuando se active el aviso push (Firebase). Hoy no | - | - |

Sin publicidad, sin analítica, sin venta de datos.

## 7. Resto de declaraciones habituales
- Anuncios: No. ID de publicidad: la app no lo usa.
- Aplicación de noticias: No. COVID-19: No. Gobierno: No. Salud: No.
- Funciones financieras: No.
- Categoría de la app: **Shopping**. Etiquetas: marketplace, segunda mano, local.

## 8. Ficha de la tienda (Main store listing)
- Nombre: Gusto Mo
- Descripción corta, descripción larga: copiar de `store/listing.md` (inglés; se pueden añadir español y tagalo en "Manage translations")
- Icono: `store/play/icon-512.png`
- Gráfico de funciones: `store/play/feature-graphic-1024x500.png`
- Capturas: de 2 a 8, hechas desde un móvil real con anuncios reales. Sin datos falsos.
- Correo de contacto: soporte@gustomoph.com. Web: https://gustomoph.com

## 9. Prueba cerrada y los 12 testers
1. Test and release > Testing > **Closed testing** > Create track (nombre: `Testers`) > Create new release. Sube el mismo `.aab`.
2. Pestaña **Testers** > Create email list (por ejemplo `12 testers`) y añade los Gmail, uno por línea o separados por comas. Guarda y marca la lista.
3. En "How testers join your test" pulsa **Copy link** y mándales ese enlace (WhatsApp, por ejemplo).
4. Cada persona lo abre en su móvil Android con el mismo Gmail que apuntaste, pulsa **Become a tester** y luego **Download it on Google Play**.
5. Tienen que mantener la app instalada **14 días seguidos**. Consejo: invita a 15 o 20 personas por si algunas se caen. Cuenta lo que Google ve como "opted-in" en el panel.
6. A los 14 días: Dashboard > **Apply for production**.

Solo cuenta la prueba **cerrada**, no la interna.
