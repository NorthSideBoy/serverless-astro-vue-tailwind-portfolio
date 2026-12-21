import { shallowRef } from 'vue'

export interface AsyncSubmissionOptions<State extends string, ErrorKey extends string> {
  idle: State
  pending: State
  success: State
  error: State
  mapError: (cause: unknown) => ErrorKey
}

/**
 * Shared submit state machine for authenticated visitor writes. The caller
 * owns the action; this composable only tracks the state and translated key.
 */
export function useAsyncSubmission<State extends string, ErrorKey extends string>(
  options: AsyncSubmissionOptions<State, ErrorKey>,
) {
  const state = shallowRef<State>(options.idle)
  const error = shallowRef<ErrorKey | null>(null)

  async function run(action: () => Promise<void>): Promise<boolean> {
    state.value = options.pending
    error.value = null

    try {
      await action()
      state.value = options.success
      return true
    } catch (cause) {
      error.value = options.mapError(cause)
      state.value = options.error
      return false
    }
  }

  function reset(): void {
    state.value = options.idle
    error.value = null
  }

  return { state, error, run, reset }
}
