# Publicar la web de Gusto Mo, paso a paso (unos 30 minutos)

La base de datos ya está lista. Solo faltan estos pasos, que hay que hacer con tus cuentas.

## 1. Poner la web en internet con Vercel
1. Entra en **vercel.com** y pulsa **Sign Up** > **Continue with GitHub** (la cuenta `garciamartinezelena1-ai`).
2. Pulsa **Add New…** > **Project**. Busca **gusto-mo-app** y pulsa **Import**.
   Si no aparece, pulsa "Adjust GitHub App Permissions" y da acceso a ese repositorio.
3. En **Environment Variables** añade estas dos (nombre a la izquierda, valor a la derecha):

   | Nombre | Valor |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://lhmryexyeocupiplugrk.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_zz4UX9sNY8f6T2d73dLvcA_6_JP60bp` |

   Opcional: `NEXT_PUBLIC_SUPPORT_EMAIL` con tu correo de soporte (sale en Ayuda y en los textos legales).
4. Pulsa **Deploy**. En 2-3 minutos te da una dirección tipo `https://gusto-mo-app.vercel.app`. Cópiala.

## 2. Decirle a Supabase cuál es tu web
En **supabase.com** > proyecto **gusto-mo** > **Authentication** > **URL Configuration**:
- **Site URL**: la dirección de Vercel.
- **Redirect URLs** > **Add URL**: la dirección de Vercel seguida de `/**` (por ejemplo `https://gusto-mo-app.vercel.app/**`).
- Pulsa **Save**.

## 3. Activar el acceso con teléfono (SMS)
**Authentication** > **Sign In / Providers** > **Phone** > actívalo. Hace falta un proveedor de SMS (Twilio, MessageBird…):
crea la cuenta allí y pega las claves en esa pantalla. Es lo único que cuesta dinero por uso.
Sin esto, nadie puede publicar anuncios (la base de datos exige teléfono verificado para vender).

## 4. Activar Google
**Authentication** > **Providers** > **Google**. Necesita un "Client ID" y "Client Secret" de Google Cloud
(console.cloud.google.com > APIs y servicios > Credenciales > ID de cliente de OAuth > Aplicación web).
En Google pon como URI de redirección la que Supabase te muestra en esa pantalla.

## 5. Primera prueba real
Abre la dirección de Vercel en el móvil, regístrate, publica un anuncio con fotos, y desde otra cuenta escríbele y haz una oferta.
Apunta todo lo que falle y se corrige.

## 6. Ser administrador (para moderar denuncias)
Después de registrarte: en Supabase > **SQL Editor**, ejecuta (cambiando el correo o teléfono por el tuyo):
```sql
insert into public.admin_users (user_id)
select id from auth.users where email = 'TU_CORREO@ejemplo.com';
```
Esto no se puede hacer desde la app, a propósito.
