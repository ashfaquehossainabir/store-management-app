export function PageHeader({ title, subtitle, actions }) {
  return (
    <header className="page-header">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export default function PageShell({ children, ...header }) {
  return (
    <main className="page">
      <PageHeader {...header} />
      {children}
    </main>
  );
}
