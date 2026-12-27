import { ExtensionContext } from "@foxglove/extension";

import { createInitPanel } from "./panel/FlightPanel";
import { PANELS } from "./panel/panels";

export function activate(extensionContext: ExtensionContext): void {
  for (const panel of PANELS) {
    extensionContext.registerPanel({ name: panel.name, initPanel: createInitPanel(panel) });
  }
}
