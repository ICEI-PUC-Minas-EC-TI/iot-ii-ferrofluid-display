/** Teto da duração total da animação, igual ao do backend e do firmware. */
export const MAX_TOTAL_MS = 30_000;

/**
 * Menor duração de um quadro. PROVISÓRIA: depende do tempo de resposta do
 * hardware e deve ser medida na bancada (mesmo valor do backend e do firmware).
 */
export const MIN_FRAME_MS = 200;

export type Repeat = { loop: boolean; times: number; untilLimit: boolean };

export function effectiveRepeat(repeat: Repeat): number | null {
	if (!repeat.loop) return 1;
	return repeat.untilLimit ? null : repeat.times;
}

export function maxFrames(frameMs: number): number {
	return Math.floor(MAX_TOTAL_MS / frameMs);
}

export function maxTimes(frames: number, frameMs: number): number {
	return Math.max(1, Math.floor(MAX_TOTAL_MS / (frames * frameMs)));
}

export function totalMs(
	frames: number,
	frameMs: number,
	repeat: number | null,
): number {
	if (repeat === null) return MAX_TOTAL_MS;
	return Math.min(MAX_TOTAL_MS, frames * frameMs * repeat);
}

export function timingIssue(
	frames: number,
	frameMs: number,
	repeat: Repeat,
): string | null {
	if (!Number.isInteger(frames) || frames < 1)
		return "A animação deve ter um número inteiro de quadros, de no mínimo 1.";
	if (!Number.isInteger(frameMs))
		return "A duração do quadro deve ser um número inteiro de milissegundos.";
	if (frameMs < MIN_FRAME_MS || frameMs > MAX_TOTAL_MS)
		return `A duração do quadro deve ficar entre ${MIN_FRAME_MS} ms e ${MAX_TOTAL_MS} ms.`;
	const volta = frames * frameMs;
	if (volta > MAX_TOTAL_MS)
		return "Uma volta da animação passa de 30 s. Remova quadros ou diminua a duração.";
	const vezes = effectiveRepeat(repeat);
	if (vezes !== null && (!Number.isInteger(vezes) || vezes < 1))
		return "As repetições devem ser um inteiro maior ou igual a 1.";
	if (vezes !== null && volta * vezes > MAX_TOTAL_MS)
		return "A animação com essas repetições passa de 30 s. Diminua as repetições.";
	return null;
}

export function previewSteps(
	frames: number,
	frameMs: number,
	repeat: number | null,
): { index: number; ms: number }[] {
	if (!Number.isInteger(frames) || frames < 1) return [];
	if (!Number.isInteger(frameMs) || frameMs < 1) return [];
	const total = totalMs(frames, frameMs, repeat);
	const steps: { index: number; ms: number }[] = [];
	let elapsed = 0;
	for (let n = 0; elapsed < total; n++) {
		const ms = Math.min(frameMs, total - elapsed);
		steps.push({ index: n % frames, ms });
		elapsed += ms;
	}
	return steps;
}
