import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import type { Frame } from "./frame";
import type { FrameAction } from "./frameReducer";

type PixelGridProps = {
	frame: Frame;
	dispatch: (action: FrameAction) => void;
};

const COLOR_OFF = "#fafafa";
const COLOR_ON = "#0a0a0a";

export function PixelGrid({ frame, dispatch }: PixelGridProps) {
	const cols = frame[0]?.length ?? 0;
	// Valor que o arrasto atual está pintando; null quando o ponteiro não está pressionado.
	const painting = useRef<boolean | null>(null);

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
