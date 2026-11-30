import type { RunActionOptions, SectionActionMap } from "./types.js";

export function composeSectionActions<TData extends object>(
  actions?: SectionActionMap<TData>,
  runAction?: RunActionOptions<TData>,
): SectionActionMap<TData> | undefined {
  const selected = runAction?.selectAction(runAction.lastRun);
  if (!actions && !selected) return undefined;
  if (!selected) return actions;
  let key = "runAction";
  let suffix = 1;
  while (actions && key in actions) {
    key = `runAction:selected:${suffix}`;
    suffix++;
  }
  return { ...actions, [key]: selected };
}
