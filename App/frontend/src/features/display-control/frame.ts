export type Frame = boolean[][];

export function createFrame(rows: number, cols: number): Frame {
	return Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
}

export function resizeFrame(frame: Frame, rows: number, cols: number): Frame {
	return Array.from({ length: rows }, (_, row) =>
		Array.from({ length: cols }, (_, col) => frame[row]?.[col] ?? false),
	);
}
