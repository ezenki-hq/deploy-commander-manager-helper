import { composeSectionActions } from "@ezenki/deploy-commander-manager-sdk-core/configuration";
import { SectionActionsContent } from "./SectionActions.js";
import type { RunActionProps } from "./types.js";

export function RunAction<TData extends object>(props: RunActionProps<TData>) {
  const actions = composeSectionActions(undefined, props);
  if (!actions) return null;
  return <SectionActionsContent {...props} actions={actions} />;
}
