import { apiFetch } from "./api";

export type HistoryEntry = {
	id: number;
	rows: number;
	columns: number;
	/** Achatado em ordem de linha, com 0/1 (ADR 0004). */
	data: number[];
	createdAt: string;
};

/** Os últimos quadros enviados com sucesso, do mais recente ao mais antigo. */
export const getHistory = (): Promise<HistoryEntry[]> =>
	apiFetch<{ items: HistoryEntry[] }>("/frames/history", { auth: true }).then(
		(response) => response.items,
	);
