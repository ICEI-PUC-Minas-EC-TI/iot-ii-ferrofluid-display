import { useCallback, useEffect, useRef, useState } from "react";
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

	const stop = useCallback(() => {
		clearTimeout(timer.current);
		setIndex(null);
	}, []);

	const start = useCallback(() => {
		clearTimeout(timer.current);
		if (count < 1 || !Number.isInteger(frameMs) || frameMs < 1) {
			setIndex(null);
			return;
		}
		const steps = previewSteps(count, frameMs, repeat);
		const play = (n: number) => {
			if (n >= steps.length) {
				setIndex(null);
				return;
			}
			setIndex(steps[n].index);
			timer.current = setTimeout(() => play(n + 1), steps[n].ms);
		};
		play(0);
	}, [count, frameMs, repeat]);

	// Desmontar só cancela o timer, sem setState.
	useEffect(() => () => clearTimeout(timer.current), []);

	// `start` só muda de identidade quando quadros, duração ou repetição mudam;
	// parâmetros novos invalidam a prévia em curso.
	// biome-ignore lint/correctness/useExhaustiveDependencies: `start` é o gatilho da parada.
	useEffect(() => stop(), [start, stop]);

	return { index, playing: index !== null, start, stop };
}
