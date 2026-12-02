import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Frame } from "../display-control/frame";
import { previewSteps } from "./timing";

/**
 * Toca a prévia da animação na tela, seguindo `previewSteps`. Se `frames`
 * (quantidade), `frameMs` ou `repeat` mudarem durante a prévia, ela é parada.
 */
export function usePreview(
	frames: Frame[],
	frameMs: number,
	repeat: number | null,
) {
	const count = frames.length;
	const [index, setIndex] = useState<number | null>(null);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const steps = useMemo(
		() => (count > 0 ? previewSteps(count, frameMs, repeat) : []),
		[count, frameMs, repeat],
	);

	const stop = useCallback(() => {
		clearTimeout(timer.current);
		setIndex(null);
	}, []);

	const start = useCallback(() => {
		clearTimeout(timer.current);
		const play = (n: number) => {
			if (n >= steps.length) {
				setIndex(null);
				return;
			}
			setIndex(steps[n].index);
			timer.current = setTimeout(() => play(n + 1), steps[n].ms);
		};
		play(0);
	}, [steps]);

	// Parâmetros novos invalidam a prévia em curso; desmontar cancela o timer.
	// biome-ignore lint/correctness/useExhaustiveDependencies: `steps` muda junto com os parâmetros e é o gatilho da parada.
	useEffect(() => stop, [stop, steps]);

	return { index, playing: index !== null, start, stop };
}
