import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Frame } from "./frame";
import type { FrameAction } from "./frameReducer";

type PixelGridProps = {
	frame: Frame;
	dispatch: (action: FrameAction) => void;
};

const ARROWS: Record<string, { row: number; col: number }> = {
	ArrowUp: { row: -1, col: 0 },
	ArrowDown: { row: 1, col: 0 },
	ArrowLeft: { row: 0, col: -1 },
	ArrowRight: { row: 0, col: 1 },
};

const COLOR_OFF = "#fafafa";
const COLOR_ON = "#0a0a0a";

export function PixelGrid({ frame, dispatch }: PixelGridProps) {
	const cols = frame[0]?.length ?? 0;
	// Valor que o arrasto atual está pintando; null quando o ponteiro não está pressionado.
	const painting = useRef<boolean | null>(null);
	const gridRef = useRef<HTMLDivElement>(null);
	// Roving tabindex: só um pixel é parada de Tab; as setas percorrem o resto.
	const [focus, setFocus] = useState({ row: 0, col: 0 });
	const rows = frame.length;
	const active = {
		row: Math.min(focus.row, rows - 1),
		col: Math.min(focus.col, cols - 1),
	};

	function moveFocus(row: number, col: number) {
		const next = {
			row: Math.max(0, Math.min(rows - 1, row)),
			col: Math.max(0, Math.min(cols - 1, col)),
		};
		setFocus(next);
		gridRef.current
			?.querySelector<HTMLButtonElement>(
				`[data-row="${next.row}"][data-col="${next.col}"]`,
			)
			?.focus();
	}

	useEffect(() => {
		const stop = () => {
			painting.current = null;
		};
		window.addEventListener("pointerup", stop);
		window.addEventListener("pointercancel", stop);
		return () => {
			window.removeEventListener("pointerup", stop);
			window.removeEventListener("pointercancel", stop);
		};
	}, []);

	return (
		// biome-ignore lint/a11y/useSemanticElements: fieldset não aceita display grid de forma confiável entre navegadores
		<div
			ref={gridRef}
			role="group"
			aria-label="Matriz de pixels"
			className="grid w-full touch-none select-none gap-1.5"
			style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
		>
			{frame.map((line, row) =>
				line.map((on, col) => (
					<motion.button
						// biome-ignore lint/suspicious/noArrayIndexKey: a posição é a identidade do pixel
						key={`${row}-${col}`}
						type="button"
						data-row={row}
						data-col={col}
						tabIndex={row === active.row && col === active.col ? 0 : -1}
						aria-pressed={on}
						aria-label={`Pixel linha ${row + 1}, coluna ${col + 1}`}
						className="aspect-square rounded-md border border-black/15 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-black/60"
						initial={false}
						animate={{ backgroundColor: on ? COLOR_ON : COLOR_OFF }}
						whileTap={{ scale: 0.86 }}
						transition={{ type: "spring", stiffness: 520, damping: 32 }}
						onPointerDown={(event) => {
							// Sem isso o toque captura o ponteiro no primeiro pixel e o arrasto não chega aos outros.
							event.currentTarget.releasePointerCapture?.(event.pointerId);
							painting.current = !on;
							dispatch({ type: "set", row, col, value: !on });
						}}
						onPointerEnter={() => {
							if (painting.current === null) return;
							dispatch({ type: "set", row, col, value: painting.current });
						}}
						onFocus={() => setFocus({ row, col })}
						onKeyDown={(event) => {
							const step = ARROWS[event.key];
							if (!step) return;
							event.preventDefault();
							moveFocus(row + step.row, col + step.col);
						}}
						onClick={(event) => {
							// detail 0 = ativação por teclado; o mouse já foi tratado no pointerdown.
							if (event.detail === 0) dispatch({ type: "toggle", row, col });
						}}
					/>
				)),
			)}
		</div>
	);
}
