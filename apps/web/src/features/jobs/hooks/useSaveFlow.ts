import { useRef, useState } from "react";
import { describeSaveError, type SaveErrorInfo } from "../utils/saveErrors";

interface SendCallbacks {
  onSuccess: () => void;
  onError: (error: unknown) => void;
  onSettled: () => void;
}

/**
 * What the New and Edit pages share around a save: a synchronous in-flight guard (`isPending` is stale when two
 * submits land before React re-renders) and the mapped server error (field errors + summary message) to show.
 * `send` starts the request with the callbacks to pass to `mutate`.
 */
export function useSaveFlow() {
  const inFlight = useRef(false);
  const [saveError, setSaveError] = useState<SaveErrorInfo | undefined>();

  const save = (send: (callbacks: SendCallbacks) => void, onSuccess: () => void) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaveError(undefined);
    send({
      onSuccess,
      onError: (error) => setSaveError(describeSaveError(error)),
      onSettled: () => {
        inFlight.current = false;
      },
    });
  };

  return { save, saveError };
}
