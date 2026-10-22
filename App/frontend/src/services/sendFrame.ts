import type { Frame } from "../features/display-control/frame";

export type SendFrame = (
	frame: Frame,
	rows: number,
	cols: number,
) => Promise<void>;

export const SEND_DELAY_MS = 600;

// Mock: o contrato real com o backend ainda não existe (ADR 0003).
export const sendFrame: SendFrame = () =>
	new Promise((resolve) => setTimeout(resolve, SEND_DELAY_MS));
