import { type PointerEvent, useCallback, useEffect, useRef } from "react";
import { FERROFLUID } from "./ferrofluid";
import { computeLight } from "./light";

/**
 * Liga o ponteiro ao filtro do ferrofluido. Escreve direto nos atributos SVG (no máximo uma vez por
 * frame) porque re-renderizar a grade a cada movimento do mouse pesaria em grades grandes.
 */
export function useFerrofluidLight() {
	const boardRef = useRef<HTMLDivElement>(null);
	const lightRef = useRef<SVGFEPointLightElement>(null);
	const blurRef = useRef<SVGFEGaussianBlurElement>(null);
	const pointer = useRef<{ x: number; y: number } | null>(null);
	const pending = useRef<number | undefined>(undefined);

	const apply = useCallback(() => {
		const board = boardRef.current;
		const light = lightRef.current;
		if (!board || !light) return;
		const rect = board.getBoundingClientRect();
		const cell =
			board.querySelector("button")?.getBoundingClientRect().width ?? 0;
		const point = pointer.current && {
			x: pointer.current.x - rect.left,
			y: pointer.current.y - rect.top,
		};
		const { x, y, z } = computeLight(
			point,
			{ width: rect.width, height: rect.height },
			cell,
		);
		light.setAttribute("x", String(x));
		light.setAttribute("y", String(y));
		light.setAttribute("z", String(z));
		blurRef.current?.setAttribute(
			"stdDeviation",
			String(+(cell * FERROFLUID.blurPerCell).toFixed(2)),
		);
	}, []);

	const schedule = useCallback(() => {
		if (pending.current !== undefined) return;
		pending.current = requestAnimationFrame(() => {
			pending.current = undefined;
			apply();
		});
	}, [apply]);

	useEffect(() => {
		schedule();
		const board = boardRef.current;
		if (!board || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(schedule);
		observer.observe(board);
		return () => {
			observer.disconnect();
			if (pending.current !== undefined) cancelAnimationFrame(pending.current);
			pending.current = undefined;
		};
	}, [schedule]);

	return {
		boardRef,
		lightRef,
		blurRef,
		onPointerMove: (event: PointerEvent) => {
			pointer.current = { x: event.clientX, y: event.clientY };
			boardRef.current?.setAttribute("data-hover", "true");
			schedule();
		},
		onPointerLeave: () => {
			pointer.current = null;
			boardRef.current?.setAttribute("data-hover", "false");
			schedule();
		},
	};
}
