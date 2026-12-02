import React from "react";
import { createRoot } from "react-dom/client";
import { ManagerInterfaceRoot } from "../../shared/ManagerInterfaceRoot.js";
import { DumbCacheSetterManager } from "./DumbCacheSetterManager.js";
import "@ezenki/deploy-commander-manager-sdk-react/styles.css";

createRoot(document.getElementById("root")!).render(
  <ManagerInterfaceRoot manager="Dumb Cache Setter">
    {(wire, events) => <DumbCacheSetterManager wire={wire} events={events} />}
  </ManagerInterfaceRoot>,
);
