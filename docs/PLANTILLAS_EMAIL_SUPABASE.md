# Plantillas de email en español (Supabase)

Dónde: Supabase > Authentication > Emails > Templates. Pega el asunto y el cuerpo (modo HTML) en cada plantilla y guarda.
No cambies los textos entre llaves dobles: Supabase los rellena.

**Importante:** los botones usan `/auth/confirm?token_hash=...`. Así el enlace funciona aunque se abra en otro navegador o en el móvil (con el enlace por defecto de Supabase da error "el enlace no funcionó").

## Confirm sign up
**Asunto:** Confirma tu cuenta de Gusto Mo

```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#12241F">
  <h2 style="color:#008F7A">Bienvenido a Gusto Mo</h2>
  <p>Pulsa el botón para confirmar tu email y poder publicar anuncios en El Nido y Port Barton.</p>
  <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/sell" style="background:#00C2A8;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Confirmar mi email</a></p>
  <p style="font-size:13px;color:#5a6b66">Si no has creado una cuenta, ignora este mensaje.</p>
</div>
```

## Magic link
**Asunto:** Tu enlace para entrar en Gusto Mo

```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#12241F">
  <h2 style="color:#008F7A">Entra en Gusto Mo</h2>
  <p>Pulsa el botón para iniciar sesión. El enlace caduca en poco tiempo y solo sirve una vez.</p>
  <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=magiclink&next=/" style="background:#00C2A8;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Iniciar sesión</a></p>
  <p style="font-size:13px;color:#5a6b66">Si no lo has pedido tú, ignora este mensaje.</p>
</div>
```

## Reset password
**Asunto:** Cambia tu contraseña de Gusto Mo

```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#12241F">
  <h2 style="color:#008F7A">Cambiar contraseña</h2>
  <p>Pulsa el botón para elegir una contraseña nueva.</p>
  <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/me/password" style="background:#00C2A8;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Elegir contraseña nueva</a></p>
  <p style="font-size:13px;color:#5a6b66">Si no lo has pedido tú, ignora este mensaje: tu contraseña no cambia.</p>
</div>
```

## Change email address
**Asunto:** Confirma tu nuevo email en Gusto Mo

```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#12241F">
  <h2 style="color:#008F7A">Confirma tu nuevo email</h2>
  <p>Pulsa el botón para cambiar tu email de {{ .Email }} a {{ .NewEmail }}.</p>
  <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change&next=/me" style="background:#00C2A8;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Confirmar cambio</a></p>
</div>
```

Nota: la app está en tres idiomas, pero Supabase envía una sola plantilla por tipo. Si quieres, ponla bilingüe (español e inglés) en el mismo mensaje.
