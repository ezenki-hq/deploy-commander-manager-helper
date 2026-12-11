import type { JSONValue } from "@ezenki/deploy-commander-installer-interface";
import type { Wire } from "@ezenki/deploy-commander-installer-interface";

export interface ExtensionItem {
  manager_id: string;
  kind: string;
  url: string;
  metadata: JSONValue;
  labels?: Record<string, string>;
}
export interface ExtensionPage {
  items: ExtensionItem[];
  limit: number;
  offset: number;
  total: number;
}
export interface ExtensionFilters {
  kind?: string;
  limit?: number;
  offset?: number;
  labels?: Record<string, string>;
  label_exists?: string[];
  label_match?: "all" | "any";
  include_labels?: boolean;
  label_keys?: string[];
}
export interface ExtensionCallResult {
  status: number;
  content_type: string;
  body_base64: string;
}
export interface ExtensionActions {
  getExtensions(options?: ExtensionFilters): Promise<ExtensionPage>;
  getExtension(managerId: string): Promise<ExtensionItem>;
  callExtension(managerId: string, metadata?: JSONValue): Promise<ExtensionCallResult>;
}

export function createExtensionActions(wire: Wire): ExtensionActions {
  async function call<T>(request: string, payload: Record<string, unknown>): Promise<T> {
    const response = await wire.sendRPC({ request, payload });
    if (response.ok) return response.result as T;
    throw response.error;
  }
  return {
    getExtensions(options = {}) {
      return call("getExtensions", options as Record<string, unknown>);
    },
    getExtension(managerId) {
      if (!managerId.trim()) throw new TypeError("managerId is required");
      return call("getExtension", { manager_id: managerId });
    },
    callExtension(managerId, metadata) {
      if (!managerId.trim()) throw new TypeError("managerId is required");
      return call("callExtension", metadata === undefined ? { manager_id: managerId } : { manager_id: managerId, metadata });
    },
  };
}
