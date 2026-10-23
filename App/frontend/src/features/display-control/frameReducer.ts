import { createFrame, type Frame, resizeFrame } from "./frame";

export type FrameAction =
	| { type: "toggle"; row: number; col: number }
	| { type: "set"; row: number; col: number; value: boolean }
	| { type: "clear" }
	| { type: "resize"; rows: number; cols: number }
	/** Troca o quadro inteiro, inclusive o tamanho (histórico e favoritos). */
	| { type: "load"; frame: Frame };

function setPixel(
	frame: Frame,
	row: number,
	col: number,
	value: boolean,
): Frame {
	if (frame[row]?.[col] === undefined || frame[row][col] === value)
		return frame;
	return frame.map((line, r) =>
		r === row ? line.map((pixel, c) => (c === col ? value : pixel)) : line,
	);
}

export function frameReducer(frame: Frame, action: FrameAction): Frame {
	switch (action.type) {
		case "toggle":
			return setPixel(
				frame,
				action.row,
				action.col,
				!frame[action.row]?.[action.col],
			);
		case "set":
			return setPixel(frame, action.row, action.col, action.value);
		case "clear":
			return createFrame(frame.length, frame[0]?.length ?? 0);
		case "resize":
			return resizeFrame(frame, action.rows, action.cols);
		case "load":
			return action.frame;
	}
}
