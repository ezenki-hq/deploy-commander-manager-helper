# Packaged Installer Styles Implementation Plan

> Implement with `superpowers:executing-plans` in Luna. Check off each step after verification.

Managers opt into the installer design by importing their UI package's existing public `styles.css` and applying `dcmsdk-installer` to a wrapper. Ship the same CSS through React, Vue, Svelte, and Angular. Preserve the usual SDK theme and configuration styling outside the wrapper. Installer layout classes use the `dcmsdk-installer-` prefix. The examples own their labels, branding, and deployment behavior.

## Task 1 — Publish shared installer CSS

- [x] Add package export coverage in `test/package-exports.test.mjs`. Resolve each framework package's public `styles.css`, including Angular's built package export, and verify the generated CSS includes the installer wrapper, its scoped control styles, and representative layout classes alongside the baseline SDK classes. Confirm the installer assertions fail before the move.
- [x] Move the existing example installer stylesheet to `styles/installer.css` and import it from `styles/configuration.css` for the shared stylesheet build. Use the `dcmsdk-installer` namespace for all installer classes and animation names. Scope font, dark color scheme, box sizing, and control overrides to the wrapper. Keep any page-level reset in the example entry markup or on its explicitly opted-in root. Retain the dark slate palette, 48rem column, 640px breakpoint, status colors, visible focus, and reduced motion. Keep ordinary SDK section titles visible and use an explicit modifier for an installer card whose title is already presented by the page heading. Give layout and feedback classes documented opt-in semantics without styling unrelated application elements.
- [x] Use neutral picker field and connection label hooks in the React, Vue, Svelte, and Angular `ConnectionSection` implementations. Use those hooks for the installer layout and wrapping long IDs. Preserve field labels, selection behavior, and baseline layout outside `.dcmsdk-installer`.

## Task 2 — Migrate both example managers and document consumption

- [x] Rename the shared example `InstallerShell.tsx` module and its components to `InstallerShell`, `InstallerHeading`, `InstallerStatus`, and `InstallerCompletion`. Map the example markup to the packaged classes. Remove the example's local CSS imports from both entry points and use the existing package stylesheet import. Keep the manager names, current deployment controls, direct-open notice, and provider flow.
- [x] Document the import and wrapper in `README.md` with a short example showing the layout and standard SDK field classes. Explain how managers supply their own title and branding, which status and layout classes are available, and that the generated CSS works with all four adapters. Supersede the earlier example-only styling plan and remove its reference-specific naming from the current styling work. Leave the separate deployment runner integration guide intact.

## Task 3 — Verify consumers

- [x] Run `npm ci`, `npm run build`, `npm run format:check`, and `git diff --check`. Confirm package stylesheet tests cover every adapter and that both examples build and pass their existing status, completion, event, and connection tests using the packaged CSS entry point. Audit the diff and search current styling files for old names. If a browser fixture is available, verify two-column layout at 640px, mobile layout just below it, focus, and theme isolation. Report any browser and live behavior that remains unverified. (No interactive browser fixture was available.)
