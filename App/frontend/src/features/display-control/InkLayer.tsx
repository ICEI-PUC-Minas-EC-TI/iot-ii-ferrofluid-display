import { useEffect, useRef } from "react";
import type { Frame } from "./frame";

type InkLayerProps = {
	frame: Frame;
};

const RIPPLE_RADIUS = 2.3;
const RIPPLE_MS = 440;
const RIPPLE_STEP_MS = 45;

function prefersReducedMotion(): boolean {
	return (
		typeof window.matchMedia === "function" &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches
	);
}

/** Tinta preta dos pixels ligados: desenhada sobre os botões e fundida pelo filtro `.ferrofluid`. */
export function InkLayer({ frame }: InkLayerProps) {
	const cols = frame[0]?.length ?? 0;
	const wobs = useRef<(HTMLDivElement | null)[]>([]);
	const previous = useRef(frame);

	useEffect(() => {
		const before = previous.current;
		previous.current = frame;
		if (before === frame || prefersReducedMotion()) return;
		frame.forEach((line, row) => {
			line.forEach((on, col) => {
				if (on === before[row]?.[col]) return;
				ripple(frame, wobs.current, row, col);
			});
		});
	}, [frame]);

	return (
		<div
			aria-hidden="true"
			className="ferrofluid pointer-events-none absolute inset-0 grid"
			style={{
				gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
				gap: "var(--pixel-gap)",
			}}
		>
			{frame.map((line, row) =>
				line.map((on, col) => {
					const index = row * cols + col;
					return (
						<div
							key={index}
							data-ink-slot
							data-on={on}
							className="ink-slot relative aspect-square"
							style={{
								["--ink-duration" as string]: `${3.5 + ((index * 37) % 30) / 10}s`,
								["--ink-delay" as string]: `${-((index * 53) % 60) / 10}s`,
							}}
						>
							<div
								ref={(element) => {
									wobs.current[index] = element;
								}}
								className="absolute inset-0"
							>
								<div className="ink-blob absolute inset-0" />
							</div>
						</div>
					);
				}),
			)}
		</div>
	);
}

function ripple(
	frame: Frame,
	wobs: (HTMLDivElement | null)[],
	row: number,
	col: number,
) {
	const cols = frame[0]?.length ?? 0;
	for (let dr = -2; dr <= 2; dr++) {
		for (let dc = -2; dc <= 2; dc++) {
			const distance = Math.hypot(dr, dc);
			if (distance === 0 || distance > RIPPLE_RADIUS) continue;
			if (!frame[row + dr]?.[col + dc]) continue;
			wobs[(row + dr) * cols + col + dc]?.animate?.(
				[
					{ transform: "scale(1)" },
					{ transform: `scale(${1 + 0.17 / distance})`, offset: 0.35 },
					{ transform: "scale(1)" },
				],
				{
					duration: RIPPLE_MS,
					delay: distance * RIPPLE_STEP_MS,
					easing: "ease-out",
				},
			);
		}
	}
}
