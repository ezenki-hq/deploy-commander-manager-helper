#!/usr/bin/env bash
set -euo pipefail

npm logout
npm login
npm run build

npm publish --workspace=@ezenki/deploy-commander-manager-sdk-core
npm publish --workspace=@ezenki/deploy-commander-manager-sdk-react
npm publish --workspace=@ezenki/deploy-commander-manager-sdk-vue
npm publish --workspace=@ezenki/deploy-commander-manager-sdk-svelte
npm publish --workspace=@ezenki/deploy-commander-manager-sdk-angular
