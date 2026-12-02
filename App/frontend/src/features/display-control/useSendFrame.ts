import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "../../services/errorMessages";
import { type SendFrame, sendFrame } from "../../services/sendFrame";

export type SendStatus = "idle" | "sending" | "success" | "error";

export const SUCCESS_RESET_MS = 2000;

export function useSendAction<A extends unknown[]>(
	send: (...args: A) => Promise<void>,
) {
	const [status, setStatus] = useState<SendStatus>("idle");
	const [error, setError] = useState<string | null>(null);
	const inFlight = useRef(false);
	const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

	useEffect(() => () => clearTimeout(resetTimer.current), []);

	const run = useCallback(
		async (...args: A) => {
			if (inFlight.current) return;
			inFlight.current = true;
			clearTimeout(resetTimer.current);
			setError(null);
			setStatus("sending");
			try {
				await send(...args);
				setStatus("success");
				resetTimer.current = setTimeout(
					() => setStatus("idle"),
					SUCCESS_RESET_MS,
				);
			} catch (e) {
				setError(errorMessage(e));
				setStatus("error");
			} finally {
				inFlight.current = false;
			}
		},
		[send],
	);

	const dismissError = useCallback(() => setError(null), []);

	return { status, send: run, error, dismissError };
}

export function useSendFrame(send: SendFrame = sendFrame) {
	return useSendAction(send);
}
