# Installer Button Colors Implementation Plan

> Use `superpowers:executing-plans` in Luna. Check each step after verification.

## Approved design

In the dark installer shell, Install and Install Setter get a solid sky-blue background (`#38BDF8`) with dark slate text (`#0F172A`) and a lighter blue on hover (`#7DD3FC`). Create Connection gets a solid white background (`#FFFFFF`) with black text (`#000000`). This covers both the connection picker and the resource owner's create form. Use the existing primary action variant and scope the palette to the opt-in installer shell.

## Implementation and verification

- [x] Run `npm ci` with Node 24.22.2.
- [x] Add package style assertions for all adapters and React class assertions for both Create Connection buttons. The new assertions failed before product changes as expected.
- [x] Update the installer shell colors and tag all eight adapter Create Connection buttons. Set both example Install descriptors to the primary variant.
- [x] Run `npm run build`. Lint, framework compilation and type checks, 105 Node tests, 11 Angular runtime tests, 13 Svelte tests, both example builds, and 64 example tests passed. `git diff --check` passed and an audit found the selector on all eight buttons. Browser appearance was not separately tested.

## Final review

Self-reviewed the complete diff against the approved design. No worktree was used. The change remains unmerged in the current workspace.
