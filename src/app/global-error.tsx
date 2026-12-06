'use client';

// Last-resort screen if even the root layout fails. It cannot use the translation provider, so it is trilingual and self-contained.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#F2FAF7', color: '#12241F', minHeight: '100dvh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24 }}>
        <main role="alert" style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 22 }}>Gusto Mo</h1>
          <p>Something went wrong. Please try again in a moment.</p>
          <p>May nangyaring problema. Subukan ulit mamaya.</p>
          <p>Algo salió mal. Inténtalo de nuevo en un momento.</p>
          <button onClick={reset} style={{ marginTop: 12, minHeight: 48, padding: '0 24px', border: 0, borderRadius: 14, background: '#008F7A', color: '#fff', fontWeight: 700, fontSize: 16 }}>Retry</button>
        </main>
      </body>
    </html>
  );
}
