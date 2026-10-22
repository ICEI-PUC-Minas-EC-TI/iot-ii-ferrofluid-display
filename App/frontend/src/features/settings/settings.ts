export type Settings = { rows: number; cols: number };

export const DEFAULT_SETTINGS: Settings = { rows: 9, cols: 16 };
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
		const { rows, cols } = (parsed ?? {}) as Record<string, unknown>;
		return {
			rows: clampDimension(
				typeof rows === "number" ? rows : Number.NaN,
				DEFAULT_SETTINGS.rows,
			),
			cols: clampDimension(
				typeof cols === "number" ? cols : Number.NaN,
				DEFAULT_SETTINGS.cols,
			),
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
