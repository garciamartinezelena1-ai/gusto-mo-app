import { PgShell } from './PgShell';

/** Inner page frame: the design's header and footer, a big title, and a content column (narrow for forms, wide for grids). */
export async function PgPage({ title, wide, bare, children }: { title?: string; wide?: boolean; bare?: boolean; children: React.ReactNode }) {
  return (
    <PgShell bare={bare}>
      <div className="wrap pgpage" style={{ paddingTop: 28, paddingBottom: 48, ...(wide ? null : { maxWidth: 760 }) }}>
        {title && <h1 style={{ fontSize: 34, marginBottom: 18 }}>{title}</h1>}
        <div className="pgbody">{children}</div>
      </div>
    </PgShell>
  );
}
