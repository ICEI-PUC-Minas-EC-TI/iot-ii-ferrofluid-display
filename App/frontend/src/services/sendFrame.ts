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

/** O inverso de `flattenFrame`: remonta o quadro a partir de `data` e das dimensões. */
export function unflattenFrame(
	data: number[],
	rows: number,
	cols: number,
): Frame {
	return Array.from({ length: rows }, (_, row) =>
		Array.from({ length: cols }, (_, col) => data[row * cols + col] === 1),
	);
}

export const sendFrame: SendFrame = (frame, rows, cols) =>
	apiFetch("/frames", {
		method: "POST",
		auth: true,
		body: { rows, columns: cols, data: flattenFrame(frame) },
	});
