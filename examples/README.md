# Reference managers

The examples exercise this repository's Manager Helper SDK directly. Install dependencies from the repository root with `npm ci`. Build the SDK and both manager interfaces with `npm run build`. Run manager tests with `npm test --workspace=@ezenki/dumb-cache-manager` and `npm test --workspace=@ezenki/dumb-cache-setter-manager`. Run either Go test suite with `go test -race ./...` from its application folder.

Build and publish both app images with `./build.sh`. Docker authentication must already be configured. The script builds both images before pushing either. It exits at the first failure. A completed push is not proof of a live manager deployment.

Publish the already-built manager interfaces to your Deploy Commander setup from the repository root:

```sh
npm ci
npm run build
npm run publish:managers
```

The combined command publishes `dumb-cache` first, then `dumb-cache-setter`, and stops if either publish fails. To publish only one manager, run:

```sh
npm run publish:manager --workspace=@ezenki/dumb-cache-manager
npm run publish:manager --workspace=@ezenki/dumb-cache-setter-manager
```

Before publishing, set `COMMANDER_URL`, `COMMANDER_USERNAME`, and `COMMANDER_PASSWORD` in the shell environment, or copy the corresponding `.env.example` to `.env` beside each manager's `deploy-commander.json` and fill in the credentials. Local `.env` files are ignored by Git. The CLI reads these values and publishes each workspace's existing `dist` directory; it does not build it. After publishing, open the `dumb-cache` manager to install/publish the resource, then open `dumb-cache-setter` to create a connection and deploy the consumer.

Application image build/push is separate: `./build.sh` builds and pushes `ezenki/dumb-cache:latest` and `ezenki/dumb-cache-setter:latest`.

## Local workflow

1. Install Dumb Cache through its manager. Its runner deployment owns and publishes the `dumb-cache` resource on a private Docker network.
2. Open the Setter manager. Select an existing authorized connection or request one. The Helper SDK opens the provider manager and returns the resulting connection.
3. Install Setter. Its runner plan references both the resource UUID and authorized connection UUID. The runner attaches Setter to the resource network and sets `CACHE_URL=http://dumb-cache:8080`.
4. Reach the app on the Docker host at port 8081, or use an SSH tunnel for a remote host. Enter keys and string values, then Set and Get. Missing keys display `null`.
5. Tear down Setter first. Its connection remains reusable. Tear down Cache second. The runner removes the owned resource and Deploy Commander removes its attached connections as the documented contract specifies.

Deploy both managers on the same Docker daemon so the Setter runner can join the Cache network. Verify run records and resource/connection state in Deploy Commander. A successful run status alone does not verify each teardown side effect. The live manager workflow requires a Deploy Commander environment and has not been verified in this repository environment.
