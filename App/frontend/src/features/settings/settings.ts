/**
 * Sem `override`, `rows` e `cols` são o último tamanho que o backend informou (o padrão de
 * desenvolvimento antes da primeira resposta). Com `override`, são o tamanho escolhido pelo usuário.
 */
export type Settings = { rows: number; cols: number; override: boolean };

export const DEFAULT_SETTINGS: Settings = {
	rows: 9,
	cols: 16,
	override: false,
};
export const DIMENSION_MIN = 1;
export const DIMENSION_MAX = 32;
export const STORAGE_KEY = "ferrofluid.settings";

export function clampDimension(value: number, fallback: number): number {
	if (!Number.isFinite(value)) return fallback;
	return Math.min(DIMENSION_MAX, Math.max(DIMENSION_MIN, Math.trunc(value)));
}

export function loadSettings(): Settings {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw === null) return DEFAULT_SETTINGS;
		const parsed: unknown = JSON.parse(raw);
		const { rows, cols, override } = (parsed ?? {}) as Record<string, unknown>;
		const isOverride = override === true;
		// O limite de 32 vale para o que o usuário digita; o tamanho vindo do backend não é cortado.
		const read = (value: unknown, fallback: number) => {
			const n = typeof value === "number" ? value : Number.NaN;
			if (isOverride) return clampDimension(n, fallback);
			return Number.isInteger(n) && n >= DIMENSION_MIN ? n : fallback;
		};
		return {
			override: isOverride,
			rows: read(rows, DEFAULT_SETTINGS.rows),
			cols: read(cols, DEFAULT_SETTINGS.cols),
		};
	} catch {
		return DEFAULT_SETTINGS;
	}
}

export function saveSettings(settings: Settings): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
	} catch {
		// storage indisponível: a configuração vale só até recarregar
	}
}
