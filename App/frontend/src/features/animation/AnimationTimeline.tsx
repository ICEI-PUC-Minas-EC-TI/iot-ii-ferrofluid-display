import { motion } from "motion/react";
import { memo, useMemo } from "react";
import type { Frame } from "../display-control/frame";
import { frameToSvgUrl } from "../display-control/frameSvg";

type AnimationTimelineProps = {
	frames: Frame[];
	selected: number;
	canAdd: boolean;
	canRemove: boolean;
	onSelect: (index: number) => void;
	onAdd: () => void;
	onRemove: () => void;
};

const ACTION =
	"flex size-16 shrink-0 items-center justify-center rounded-xl border border-black/15 bg-white/50 text-xl text-neutral-900 outline-none transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-black/60 aria-disabled:opacity-50";

type ThumbProps = {
	frame: Frame;
	number: number;
	current: boolean;
	onSelect: () => void;
};

// A miniatura (SVG) só é gerada de novo quando a referência do quadro muda.
const Thumb = memo(function Thumb({
	frame,
	number,
	current,
	onSelect,
}: ThumbProps) {
	const url = useMemo(() => frameToSvgUrl(frame), [frame]);
	return (
		<button
			type="button"
			aria-label={`Quadro ${number}`}
			aria-current={current ? "true" : undefined}
			onClick={onSelect}
			className={`h-16 shrink-0 overflow-hidden rounded-xl border-2 outline-none focus-visible:ring-2 focus-visible:ring-black/60 ${current ? "border-neutral-900" : "border-transparent"}`}
		>
			<img src={url} alt="" draggable={false} className="h-full w-auto" />
		</button>
	);
});

export function AnimationTimeline({
	frames,
	selected,
	canAdd,
	canRemove,
	onSelect,
	onAdd,
	onRemove,
}: AnimationTimelineProps) {
	return (
		<div className="flex items-center gap-2 overflow-x-auto p-1">
			{frames.map((frame, i) => (
				<Thumb
					// biome-ignore lint/suspicious/noArrayIndexKey: os quadros não têm id; a ordem é a identidade.
					key={i}
					frame={frame}
					number={i + 1}
					current={i === selected}
					onSelect={() => onSelect(i)}
				/>
			))}
			<motion.button
				type="button"
				whileTap={{ scale: 0.95 }}
				aria-label="Adicionar quadro"
				aria-disabled={!canAdd}
				className={ACTION}
				// aria-disabled em vez de disabled: o botão desabilitado perderia o foco do teclado.
				onClick={() => canAdd && onAdd()}
			>
				+
			</motion.button>
			<motion.button
				type="button"
				whileTap={{ scale: 0.95 }}
				aria-label="Remover quadro"
				aria-disabled={!canRemove}
				className={ACTION}
				onClick={() => canRemove && onRemove()}
			>
				−
			</motion.button>
		</div>
	);
}
