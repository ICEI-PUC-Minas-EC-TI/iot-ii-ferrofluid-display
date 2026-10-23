import { apiFetch } from "./api";

export type DisplaySize = { rows: number; columns: number };

export const getDisplay = (): Promise<DisplaySize> =>
	apiFetch<DisplaySize>("/display", { auth: true });
