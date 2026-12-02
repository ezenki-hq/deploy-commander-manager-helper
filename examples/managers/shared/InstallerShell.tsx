import React from "react";

export function InstallerShell({
  manager,
  children,
}: {
  manager: "Dumb Cache" | "Dumb Cache Setter";
  children: React.ReactNode;
}) {
  const mark = manager === "Dumb Cache" ? "C" : "S";
  return (
    <main className="dcmsdk-installer-shell">
      <div className="dcmsdk-installer-content">
        <header className="dcmsdk-installer-brand">
          <span className="dcmsdk-installer-mark" aria-hidden="true">
            {mark}
          </span>
          <div>
            <p className="dcmsdk-installer-brand-name">{manager}</p>
            <p className="dcmsdk-installer-brand-subtitle">
              Deploy Commander installer
            </p>
          </div>
        </header>
        <div className="dcmsdk-installer-brand-divider" />
        {children}
      </div>
    </main>
  );
}

export function InstallerHeading({
  eyebrow,
  title,
  description,
  status,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  status?: React.ReactNode;
}) {
  return (
    <div className="dcmsdk-installer-page-heading">
      <div className="dcmsdk-installer-heading-copy">
        <p className="dcmsdk-installer-eyebrow">{eyebrow}</p>
        <h1 className="dcmsdk-installer-title">{title}</h1>
        {description && (
          <p className="dcmsdk-installer-description">{description}</p>
        )}
      </div>
      {status}
    </div>
  );
}

export function InstallerStatus({
  label,
  working = false,
  error = false,
}: {
  label: string;
  working?: boolean;
  error?: boolean;
}) {
  return (
    <span
      className={`dcmsdk-installer-pill${error ? " dcmsdk-installer-pill-error" : working ? " dcmsdk-installer-pill-working" : ""}`}
      role="status"
    >
      <span className="dcmsdk-installer-pill-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

export function InstallerCompletion({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="dcmsdk-installer-completion" role="status">
      <span className="dcmsdk-installer-check" aria-hidden="true">
        ✓
      </span>
      <p>{children}</p>
    </div>
  );
}
