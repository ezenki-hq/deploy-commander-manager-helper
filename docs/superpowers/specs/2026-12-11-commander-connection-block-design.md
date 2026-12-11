# Commander connection block design

A requesting manager can add a block to its own interface to request a connection with the reserved Commander manager. The block gathers the request and opens Commander's approval interface. An operator approves or denies the request there.

## Approaches

The existing React, Vue, Svelte, and Angular SDK packages could each export the block. That would reuse their install and release paths, with the block distributed alongside the other SDK components. The user chose four dedicated npm packages in their own folder. This lets a manager install the block without adding its framework's general SDK UI package. The new packages share the framework-independent request code in the existing SDK core.

## Packages

Add `connection-block/react`, `connection-block/vue`, `connection-block/svelte`, and `connection-block/angular` as npm workspaces in the helper. Publishable names follow `@ezenki/deploy-commander-connection-block-<framework>`. Each package exports `CommanderConnectionBlock`, its adapter types, and `./styles.css`. Use the repository's framework peer versions, package formats, and shared `dcmsdk-` styles. Svelte exposes a compiler-ready entry and Angular provides a standalone component with selector `dcmsdk-commander-connection-block`. Packages install independently with the SDK core and the appropriate framework peer.

## Component behavior

The manager supplies its existing `Wire` and selects one of two modes using the same component.

- `user` shows an editable request form. The optional password uses a masked field. Connection labels can be entered as a JSON object of string values. Enabling extension registration reveals fields for kind, URL, optional extension labels, and optional JSON metadata. An empty password is omitted so the Commander approval page supplies its usual generated editable password. Leaving extension registration disabled omits it from the request.
- `manager` takes a typed `getRequest` callback that can supply the same data synchronously or asynchronously. The block renders the request button and status feedback. It calls `getRequest` only when the user clicks **Request connection**.

In both modes, the block handles submitting, waiting, approval, denial, and failure. Repeated clicks during a request open at most one child. Denial and failure allow another explicit attempt. Approval reports the verified connection and the runner descriptors to the manager through a framework-native callback or event. A component unmount suppresses late UI and callback updates while leaving the host-owned child lifecycle intact. Passwords stay out of status messages, diagnostics, emitted results, and persistent frontend state.

## Request and result

Share the payload builder, input validation, request flow, and submission state in `packages/core/src/connections`. Discover the reserved manager through `getManagers` using the `commander` name and kind, and verify the exact match. Reject missing or ambiguous matches. Resolve the requesting manager identity from the wire. Use the discovered Commander **manager ID** with `wire.startInterface` and await `child.close`.

Send `{ action: "create-connection", labels?, metadata?: { createUser?: { password }, extension?: { kind, url, labels?, metadata? } } }`. Keep connection labels and extension labels distinct. Validate entered or manager-supplied values before launch. An extension needs a nonblank kind and an absolute HTTP(S) URL with a host and without credentials or a fragment. Preserve the supplied path and query and accept all JSON values for extension metadata. Existing Commander approval handles repeat requests, credential preservation, and extension updates.

Use the connection IDs in the approval result and the requesting manager's authorized connection and resource reads to verify the result. Confirm the connection belongs to the requesting manager, the resource is the reserved Commander resource owned by the discovered manager, and the result refers to that same connection and resource. The current approval page uses the resource ID in the outer `close.manager` field on success, so bind the close to the child instance through the wire. Expose the verified connection summary and validated `platform_connection` and `manager_api` descriptors. Treat Commander's denial as a normal outcome and surface validation, transport, and malformed-response failures with credential-free messages.

This change uses the existing Commander approval, installer wire, and agent contracts. A request can create an ordinary Commander connection or include extension registration. The generic connection picker and owner-side `CreateConnectionSection` retain their existing API and behavior.

## Verification and delivery

Run the helper's full build with its workspace checks, package-consumer fixtures, and runtime tests for all four adapters. Cover equivalent wire payloads for both modes, absence of optional fields, invalid input, discovery failures, denial, approval verification, duplicate clicks, and unmount during approval. Inspect all four npm tarballs and their exported JavaScript, declarations, and prebuilt CSS. Document installs and both modes in the helper. Registry publishing and live deployment are separate release actions.
