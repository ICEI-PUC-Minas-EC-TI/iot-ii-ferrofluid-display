import type { Frame } from "../features/display-control/frame";
import { apiFetch } from "./api";

export type SendFrame = (
	frame: Frame,
	rows: number,
	cols: number,
) => Promise<void>;

/** Achata o quadro em ordem de linha, com 0/1, como o contrato do ADR 0004. */
export function flattenFrame(frame: Frame): number[] {
	return frame.flatMap((row) => row.map((on) => (on ? 1 : 0)));
}

export const sendFrame: SendFrame = (frame, rows, cols) =>
	apiFetch("/frames", {
		method: "POST",
		auth: true,
		body: { rows, columns: cols, data: flattenFrame(frame) },
	});
