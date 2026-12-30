import { parseExecutionHostId } from '#shared/execution-host/execution-host'
import { pairingEnvironmentId } from '#shared/remote-runtime/relay/relayed-wsl-host-id'
import type { Store } from '../../../persistence/loading-store/store'
import { forgetPortForwardsOfRemovedEnvironments } from '../port-forwarding/runtime-environment-port-forwards'
import { getRuntimeEnvironmentRegistryRoot } from './runtime-environment-registry-root'
import { forgetRemovedRuntimeEnvironments } from './runtime-environment-removal-hooks'
import { reconcileOrphanedRuntimeSessions } from './runtime-environment-session-reconcile'
import { isKeptRuntimeHost, readKnownRuntimeHostIds } from './runtime-known-host-ids'

/** The known hosts prove which are gone; their sessions and port forwards go with them. */
export async function retireStateOfRemovedEnvironments(store: Store): Promise<void> {
  const defaultHost = parseExecutionHostId(store.getSettings().defaultWorktreeHostId)
  const known = await readKnownRuntimeHostIds(getRuntimeEnvironmentRegistryRoot())
  // First, so a connection retired later has no unsaved texts to hand back to a dropped session.
  await forgetRemovedRuntimeEnvironments(known)
  if (
    known &&
    defaultHost?.kind === 'runtime' &&
    !isKeptRuntimeHost(pairingEnvironmentId(defaultHost.environmentId), known) &&
    store.getSettings().defaultWorktreeHostId === defaultHost.id
  ) {
    store.updateSettings({ defaultWorktreeHostId: null }, { notifyListeners: true })
  }
  try {
    reconcileOrphanedRuntimeSessions(store, known)
  } catch (error) {
    console.warn('[runtime-environments] orphaned session reconcile failed:', error)
  }
  await forgetPortForwardsOfRemovedEnvironments(known)
}
