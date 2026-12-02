import type { Frame } from "../features/display-control/frame";
import { apiFetch } from "./api";
import { flattenFrame } from "./sendFrame";

export type AnimationPayload = {
	frames: Frame[];
	frameMs: number;
	/** `null` repete até o limite de duração. */
	repeat: number | null;
};

export type SendAnimation = (
	animation: AnimationPayload,
	rows: number,
	cols: number,
) => Promise<void>;

export const sendAnimation: SendAnimation = (
	{ frames, frameMs, repeat },
	rows,
	cols,
) =>
	apiFetch("/animations", {
		method: "POST",
		auth: true,
		body: {
			rows,
			columns: cols,
			frame_ms: frameMs,
			repeat,
			frames: frames.map(flattenFrame),
		},
	});
