import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type CarouselItem, CircularCarousel } from "./CircularCarousel";

type CarouselOverlayProps = {
	open: boolean;
	loading: boolean;
	items: CarouselItem[];
	/** Largura ÷ altura dos cards. */
	aspectRatio: number;
	/** Sentido do giro automático. */
	direction: "left" | "right";
	/** Nome da vista, lido pelos leitores de tela. */
	label: string;
	emptyMessage: string;
	onSelect: (index: number) => void;
	/** Esc e clique fora. */
	onClose: () => void;
};

/**
 * Carrossel em tela cheia sobre o display, com o fundo desfocado. Entra e sai com a animação do
 * próprio carrossel (os cards sobem e afundam); só desmonta depois que a saída termina.
 *
 * Vai para um portal no `body`, como o `Modal`, e o desfoque fica num irmão do carrossel pelo mesmo
 * motivo: um ancestral com `backdrop-filter` viraria a raiz do fundo.
 */
export function CarouselOverlay({
	open,
	loading,
	items,
	aspectRatio,
	direction,
	label,
	emptyMessage,
	onSelect,
	onClose,
}: CarouselOverlayProps) {
	const [mounted, setMounted] = useState(open);
	if (open && !mounted) setMounted(true);
	const hasCarousel = !loading && items.length > 0;
	const stageRef = useRef<HTMLDivElement>(null);
	const onCloseRef = useRef(onClose);
	onCloseRef.current = onClose;

	useEffect(() => {
		if (!open) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") onCloseRef.current();
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [open]);

	// Teclado (setas, Enter) funciona assim que o carrossel aparece.
	useEffect(() => {
		if (open && hasCarousel)
			stageRef.current
				?.querySelector<HTMLElement>('[role="region"]')
				?.focus({ preventScroll: true });
	}, [open, hasCarousel]);

	if (!mounted) return null;

	return createPortal(
		<div
			role="dialog"
			aria-modal="true"
			aria-label={label}
			className="fixed inset-0 z-40"
		>
			<motion.button
				type="button"
				tabIndex={-1}
				aria-hidden="true"
				onClick={onClose}
				initial={{ opacity: 0 }}
				animate={{ opacity: open ? 1 : 0 }}
				transition={{ duration: 0.5 }}
				onAnimationComplete={() => {
					if (!open && !hasCarousel) setMounted(false);
				}}
				className="absolute inset-0 cursor-default bg-black/20 backdrop-blur-md"
			/>
			<div
				ref={stageRef}
				className="absolute inset-x-0 top-1/2 h-[min(72vh,540px)] -translate-y-1/2"
			>
				{hasCarousel ? (
					<CircularCarousel
						items={items}
						direction={direction}
						aspectRatio={aspectRatio}
						cardWidth={300}
						gap={30}
						focusOnClick={false}
						className="focus-visible:shadow-none!"
						fadeColor="#c9c9c6"
						captions
						exiting={!open}
						onExited={() => setMounted(false)}
						onItemClick={(_, index) => onSelect(index)}
					/>
				) : (
					<motion.p
						initial={{ opacity: 0 }}
						animate={{ opacity: open ? 1 : 0 }}
						transition={{ duration: 0.4 }}
						className="glass absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-2xl px-6 py-4 text-sm text-neutral-800"
					>
						{loading ? "Carregando…" : emptyMessage}
					</motion.p>
				)}
			</div>
		</div>,
		document.body,
	);
}
