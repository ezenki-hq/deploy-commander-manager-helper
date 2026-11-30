# Reference manager publishing implementation plan

> Execute in Luna with Superpowers executing-plans. Track completion against the steps below.

## Goal

Give operators supported commands to publish the two reference manager interfaces to their Deploy Commander instance. The uploaded interfaces must initialize in Deploy Commander and the cache owner must recognize an SDK connection request.

Both example workspaces already have `deploy-commander.json` manifests with stable manager names and a `dist` build directory. They depend on the installer interface package, whose installed `deploy-commander` CLI supports `publish --config`. The CLI creates the local manager record if needed and uploads its built interface, or replaces the interface of an existing manager. Use the existing CLI for authentication, validation, archiving, and upload. See the [Manager Interface Guide](../../integrations/MANAGER_INTERFACE_GUIDE.md#publishing-a-built-manager-interface).

## 1. Add publish commands and document the operator workflow

- [x] Add `"publish:manager": "deploy-commander publish --config deploy-commander.json"` to both manager `package.json` files. Use the CLI already installed by each workspace's installer interface dependency.
- [x] Add root `npm run publish:managers` that calls the two workspace scripts in provider-then-consumer order and stops on failure. Retain the option to publish either workspace independently. Keep `npm run build` and the two publish commands separate.
- [x] Ignore the reference managers' local `.env` files and provide placeholder-only `.env.example` files. Document `COMMANDER_URL`, `COMMANDER_USERNAME`, and `COMMANDER_PASSWORD` as exported variables for both managers, or `.env` beside each manager manifest. Never bundle credentials or change existing manager grants.
- [x] Put exact root commands in `examples/README.md`. Include `npm ci`, `npm run build`, `npm run publish:managers`, and each `npm run publish:manager --workspace=@ezenki/<workspace-name>` command. Explain where to open `dumb-cache` and `dumb-cache-setter` after upload, and identify `build.sh` as the separate app image build/push script.

## 2. Make the published entry points open correctly

- [x] Replace both entry points' undeclared `window.deployCommanderWire` dependency with the documented `createWire` from `@ezenki/deploy-commander-installer-interface`. In a shared startup module, create a wire when embedded, respond to unsupported incoming requests with a structured RPC error, and end the wire on component unmount. Pass the typed wire into each app. Keep the existing instruction for opening the manager inside Deploy Commander when viewed directly.
- [x] Fix the provider's called view to recognize the SDK's connection envelope via `isCreateConnectionInterfaceMetadata`. The envelope contains `purpose: "createConnection"` and `resourceId`. Validate the cache URL separately on the owned resource passed to `CreateConnectionSection`. Use a `ResourceProviderInterfaces` definition and keep the SDK provider responsible for connection creation and close. Give invalid invocation metadata the existing explicit structured failure action without mounting the provider.

## 3. Verify the publish paths

- [x] Run `npm ci` and `npm run build`. Both manifests must point to nonempty build output with relative entry asset URLs.
- [x] Verify that each workspace resolves its configured CLI by publishing against a disposable loopback fixture. The CLI does not accept `publish --help`. Verify the live-credential `.env` paths are ignored, and verify the root command's order and failure propagation locally without using real credentials.
- [x] Exercise the CLI upload against a disposable loopback fixture using fake credentials and validate that each uploaded archive contains its built `index.html` and assets. No live upload was performed; operators can run the documented commands against their environment.
