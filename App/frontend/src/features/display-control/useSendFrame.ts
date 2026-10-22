import { useCallback, useEffect, useRef, useState } from "react";
import { type SendFrame, sendFrame } from "../../services/sendFrame";
import type { Frame } from "./frame";

export type SendStatus = "idle" | "sending" | "success" | "error";

export const SUCCESS_RESET_MS = 2000;

export function useSendFrame(send: SendFrame = sendFrame) {
	const [status, setStatus] = useState<SendStatus>("idle");
	const inFlight = useRef(false);
	const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

	useEffect(() => () => clearTimeout(resetTimer.current), []);

	const run = useCallback(
		async (frame: Frame, rows: number, cols: number) => {
			if (inFlight.current) return;
			inFlight.current = true;
			clearTimeout(resetTimer.current);
			setStatus("sending");
			try {
				await send(frame, rows, cols);
				setStatus("success");
				resetTimer.current = setTimeout(
					() => setStatus("idle"),
					SUCCESS_RESET_MS,
				);
			} catch {
				setStatus("error");
			} finally {
				inFlight.current = false;
			}
		},
		[send],
	);

	return { status, send: run };
}
