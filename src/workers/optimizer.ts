import { solve } from '../domain/solver'
import type { Inventory, SearchConfig } from '../domain/types'
self.onmessage = (event: MessageEvent<{ inventory: Inventory; config: SearchConfig }>) => {
  try {
    const report = solve(event.data.inventory, event.data.config, (report) =>
      self.postMessage({ type: 'progress', report }),
    )
    self.postMessage({ type: 'done', report })
  } catch (e) {
    self.postMessage({ type: 'error', message: e instanceof Error ? e.message : String(e) })
  }
}
