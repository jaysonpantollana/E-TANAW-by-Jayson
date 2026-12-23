/* One small controller for the three states of a fetched view:
   loading (skeleton) → error (warm fallback with retry) → loaded.

   mountAsyncView() owns the host while it runs: each attempt clears the
   region, shows the skeleton, and then swaps in either the rendered data or
   the error state. Retrying goes straight back through the same cycle. */

import { createErrorState } from "./errorState";
import { showSkeleton, skDashboard } from "./skeleton";

export type AsyncViewOptions = {
  /** Skeleton to show while loading. Defaults to the dashboard preset. */
  skeleton?: () => Node;
  loadingLabel?: string;
  /** Custom error element; receives the retry callback. */
  error?: (retry: () => void) => HTMLElement;
  errorTitle?: string;
  errorMessage?: string;
};

export type AsyncViewController = {
  reload: () => Promise<void>;
  dispose: () => void;
};

/**
 * Loads `load()` into `host`, showing a skeleton meanwhile. On failure the
 * error state replaces it with a retry button that re-runs the same cycle.
 * `render` is responsible for appending the loaded view to the host.
 */
export function mountAsyncView<T>(
  host: HTMLElement,
  load: () => Promise<T>,
  render: (data: T) => void,
  options: AsyncViewOptions = {},
): AsyncViewController {
  let disposed = false;
  let runId = 0;

  async function run(): Promise<void> {
    const id = ++runId;
    host.replaceChildren();
    const done = showSkeleton(
      host,
      options.skeleton ?? skDashboard,
      options.loadingLabel,
    );

    try {
      const data = await load();
      done();
      if (disposed || id !== runId) return;
      render(data);
    } catch (error) {
      done();
      if (disposed || id !== runId) return;
      host.append(
        options.error?.(run) ??
          createErrorState({
            title: options.errorTitle,
            message: options.errorMessage,
            onRetry: run,
            detail: error instanceof Error ? error.message : String(error),
          }),
      );
    }
  }

  void run();

  return {
    reload: run,
    dispose() {
      disposed = true;
      host.replaceChildren();
    },
  };
}
