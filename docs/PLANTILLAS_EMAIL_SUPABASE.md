# Plantillas de email de Supabase (inglés, español y tagalo en el mismo mensaje)

Supabase envía UNA sola plantilla por tipo de email y no la traduce sola, por eso cada mensaje lleva los tres idiomas.
Dónde: Supabase > Authentication > Emails > Templates. Pega asunto y cuerpo (modo código/Source) y guarda. No cambies lo que va entre llaves.
Los botones usan `/auth/confirm?token_hash=...`: funcionan aunque el enlace se abra en otro navegador.

## 1. Confirm sign up
**Asunto:**
```
Confirm your Gusto Mo account · Confirma tu cuenta
```
**Cuerpo:**
```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#12241F">
  <h2 style="color:#008F7A">Welcome to Gusto Mo</h2>
  <p>Tap the button to confirm your email and start posting in El Nido and Port Barton.</p>
  <p>Pulsa el botón para confirmar tu email y publicar anuncios en El Nido y Port Barton.</p>
  <p>I-tap ang button para i-confirm ang email mo at makapag-post sa El Nido at Port Barton.</p>
  <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/sell" style="background:#00C2A8;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Confirm · Confirmar · Kumpirmahin</a></p>
  <p style="font-size:13px;color:#5a6b66">If you did not create an account, ignore this email.</p>
  <p style="font-size:13px;color:#5a6b66">Si no has creado una cuenta, ignora este mensaje.</p>
  <p style="font-size:13px;color:#5a6b66">Kung hindi ikaw ito, huwag pansinin.</p>
</div>
```

## 2. Magic link or OTP
**Asunto:**
```
Your Gusto Mo sign-in link · Tu enlace de entrada
```
**Cuerpo:**
```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#12241F">
  <h2 style="color:#008F7A">Sign in to Gusto Mo</h2>
  <p>Tap the button to sign in. The link works once and expires soon.</p>
  <p>Pulsa el botón para entrar. El enlace sirve una vez y caduca pronto.</p>
  <p>I-tap ang button para mag-sign in. Isang beses lang gagana ang link at mag-e-expire agad.</p>
  <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=magiclink&next=/" style="background:#00C2A8;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Sign in · Entrar · Mag-sign in</a></p>
  <p style="font-size:13px;color:#5a6b66">If you did not request this, ignore this email.</p>
  <p style="font-size:13px;color:#5a6b66">Si no lo has pedido tú, ignora este mensaje.</p>
  <p style="font-size:13px;color:#5a6b66">Kung hindi ikaw ang humiling, huwag pansinin.</p>
</div>
```

## 3. Reset password
**Asunto:**
```
Reset your Gusto Mo password · Cambia tu contraseña
```
**Cuerpo:**
```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#12241F">
  <h2 style="color:#008F7A">Reset your password</h2>
  <p>Tap the button to choose a new password.</p>
  <p>Pulsa el botón para elegir una contraseña nueva.</p>
  <p>I-tap ang button para pumili ng bagong password.</p>
  <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/me/password" style="background:#00C2A8;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">New password · Contraseña nueva · Bagong password</a></p>
  <p style="font-size:13px;color:#5a6b66">If you did not request this, ignore this email: your password stays the same.</p>
  <p style="font-size:13px;color:#5a6b66">Si no lo has pedido tú, ignora este mensaje: tu contraseña no cambia.</p>
  <p style="font-size:13px;color:#5a6b66">Kung hindi ikaw ang humiling, huwag pansinin: hindi magbabago ang password mo.</p>
</div>
```

## 4. Change email address
**Asunto:**
```
Confirm your new email · Confirma tu nuevo email
```
**Cuerpo:**
```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#12241F">
  <h2 style="color:#008F7A">Confirm your new email</h2>
  <p>Tap the button to change your email from {{ .Email }} to {{ .NewEmail }}.</p>
  <p>Pulsa el botón para cambiar tu email de {{ .Email }} a {{ .NewEmail }}.</p>
  <p>I-tap ang button para palitan ang email mo mula {{ .Email }} papuntang {{ .NewEmail }}.</p>
  <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change&next=/me" style="background:#00C2A8;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Confirm · Confirmar · Kumpirmahin</a></p>
  <p style="font-size:13px;color:#5a6b66">If you did not request this, contact us.</p>
  <p style="font-size:13px;color:#5a6b66">Si no lo has pedido tú, contáctanos.</p>
  <p style="font-size:13px;color:#5a6b66">Kung hindi ikaw ang humiling, makipag-ugnayan sa amin.</p>
</div>
```
