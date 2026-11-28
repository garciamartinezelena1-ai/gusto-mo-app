# Gusto Mo

Marketplace local para Palawan (El Nido, Puerto Princesa). Next.js (App Router, TypeScript, PWA) + Supabase + Capacitor.
Lee **STATUS.md** primero: dice qué es real, qué es mock y qué falta.

## Arranque
```bash
cp .env.example .env.local      # rellena URL y anon key de tu proyecto Supabase
npm install
supabase start && supabase db reset   # migraciones + seed (necesita Docker y Supabase CLI)
npm run dev
```
## Comprobaciones
| Comando | Qué hace |
|---|---|
| `npm run typecheck` / `npm run lint` | TypeScript y ESLint |
| `npm test` | Vitest (identificador tel/email, geo, niveles, dinero, i18n, firma de webhook) |
| `npm run test:e2e` | Playwright (build propio; OTP mockeado) |
| `npm run test:db` | pgTAP real (`supabase test db`) |
| `npm run test:db:local` | mismas pruebas en un Postgres simple con un shim de pgTAP (solo sin Supabase CLI) |

## Estructura
`supabase/migrations` (esquema + RLS + funciones) · `supabase/tests` · `supabase/functions` (pagos) · `src/app` (pantallas) ·
`src/data` (categorías, lugares PSGC) · `messages/` (tl/en/es) · `capacitor.config.ts` · `scripts/` (generadores de datos).

## Seguridad
RLS en todas las tablas; las operaciones privilegiadas (pagos, entitlements, Boost, moderación) solo en funciones SQL
`security definer` o Edge Functions con service role. Sin secretos en el cliente ni en el repo (`.env.example` solo lista nombres).
