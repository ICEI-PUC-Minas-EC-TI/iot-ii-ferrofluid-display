import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { FerrofluidFilter } from "./FerrofluidFilter";
import { pixelGap } from "./ferrofluid";
import type { Frame } from "./frame";
import type { FrameAction } from "./frameReducer";
import { InkLayer } from "./InkLayer";
import { useFerrofluidLight } from "./useFerrofluidLight";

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

export function PixelGrid({ frame, dispatch }: PixelGridProps) {
	const cols = frame[0]?.length ?? 0;
	// Valor que o arrasto atual está pintando; null quando o ponteiro não está pressionado.
	const painting = useRef<boolean | null>(null);
	const gridRef = useRef<HTMLDivElement>(null);
	// Roving tabindex: só um pixel é parada de Tab; as setas percorrem o resto.
	const [focus, setFocus] = useState({ row: 0, col: 0 });
	// O anel de foco é desenhado por cima da tinta (o botão fica escondido sob o blob quando ligado).
	const [focusRing, setFocusRing] = useState(false);
	const light = useFerrofluidLight();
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

	const template = `repeat(${cols}, minmax(0, 1fr))`;

	return (
		<div
			ref={light.boardRef}
			className="ferrofluid-board relative w-full touch-none select-none"
			style={{ ["--pixel-gap" as string]: `${pixelGap(cols)}px` }}
			onPointerMove={light.onPointerMove}
			onPointerLeave={light.onPointerLeave}
		>
			<FerrofluidFilter lightRef={light.lightRef} blurRef={light.blurRef} />
			{/* biome-ignore lint/a11y/useSemanticElements: fieldset não aceita display grid de forma confiável entre navegadores */}
			<div
				ref={gridRef}
				role="group"
				aria-label="Matriz de pixels"
				className="grid w-full"
				style={{ gridTemplateColumns: template, gap: "var(--pixel-gap)" }}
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
							className="aspect-square rounded-md border border-black/15 bg-[#fafafa] shadow-sm outline-none"
							whileTap={{ scale: 0.86 }}
							transition={{ type: "spring", stiffness: 520, damping: 32 }}
							onPointerDown={(event) => {
								// Sem isso o toque captura o ponteiro no primeiro pixel e o arrasto não chega aos outros.
								event.currentTarget.releasePointerCapture?.(event.pointerId);
								setFocusRing(false);
								painting.current = !on;
								dispatch({ type: "set", row, col, value: !on });
							}}
							onPointerEnter={() => {
								if (painting.current === null) return;
								dispatch({ type: "set", row, col, value: painting.current });
							}}
							onFocus={(event) => {
								setFocus({ row, col });
								try {
									if (event.currentTarget.matches(":focus-visible"))
										setFocusRing(true);
								} catch {
									// navegador sem :focus-visible: o anel só aparece pelas setas
								}
							}}
							onBlur={() => setFocusRing(false)}
							onKeyDown={(event) => {
								const step = ARROWS[event.key];
								if (!step) return;
								event.preventDefault();
								setFocusRing(true);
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
			<InkLayer frame={frame} />
			{focusRing && (
				<div
					aria-hidden="true"
					data-focus-ring
					data-row={active.row}
					data-col={active.col}
					className="pointer-events-none absolute rounded-md shadow-[0_0_0_2px_#fff,0_0_0_4px_#0a0a0a]"
					style={{
						width: `calc((100% - ${cols - 1} * var(--pixel-gap)) / ${cols})`,
						height: `calc((100% - ${rows - 1} * var(--pixel-gap)) / ${rows})`,
						left: `calc((100% - ${cols - 1} * var(--pixel-gap)) / ${cols} * ${active.col} + ${active.col} * var(--pixel-gap))`,
						top: `calc((100% - ${rows - 1} * var(--pixel-gap)) / ${rows} * ${active.row} + ${active.row} * var(--pixel-gap))`,
					}}
				/>
			)}
		</div>
	);
}
