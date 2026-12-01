import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { GlassSurface } from "./GlassSurface";

type ModalProps = {
	open: boolean;
	title: string;
	role?: "dialog" | "alertdialog";
	/** Esc e clique no fundo. */
	onClose: () => void;
	/** O primeiro botão recebe o foco ao abrir. */
	children: ReactNode;
};

/**
 * Base dos modais. Vai para um portal no `body`: o `backdrop-filter` do `GlassSurface` cria um
 * containing block e prenderia um `position: fixed` aninhado dentro do painel.
 *
 * O desfoque do fundo fica num irmão do diálogo, não num ancestral: um ancestral com
 * `backdrop-filter` viraria a raiz do fundo e o vidro do diálogo perderia a refração. A película
 * mais fosca (`backgroundOpacity`) garante a leitura mesmo onde o vidro refrata pouco.
 */
export function Modal({
	open,
	title,
	role = "dialog",
	onClose,
	children,
}: ModalProps) {
	const titleId = useId();
	const dialogRef = useRef<HTMLDivElement>(null);
	const onCloseRef = useRef(onClose);
	onCloseRef.current = onClose;

	useEffect(() => {
		if (!open) return;
		dialogRef.current?.querySelector("button")?.focus();
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") onCloseRef.current();
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [open]);

	return createPortal(
		<AnimatePresence>
			{open && (
				<motion.div
					key="modal"
					className="fixed inset-0 z-50 flex items-center justify-center px-4"
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0 }}
					transition={{ duration: 0.2 }}
				>
					<button
						type="button"
						tabIndex={-1}
						aria-hidden="true"
						onClick={onClose}
						className="absolute inset-0 cursor-default bg-black/20 backdrop-blur-md"
					/>
					{/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: o role é sempre dialog ou alertdialog, ambos aceitam aria-modal */}
					<div
						ref={dialogRef}
						role={role}
						aria-modal="true"
						aria-labelledby={titleId}
						className="relative w-full max-w-sm"
					>
						<GlassSurface backgroundOpacity={0.1}>
							<div className="flex flex-col gap-4">
								<h2
									id={titleId}
									className="text-lg font-semibold tracking-tight"
								>
									{title}
								</h2>
								{children}
							</div>
						</GlassSurface>
					</div>
				</motion.div>
			)}
		</AnimatePresence>,
		document.body,
	);
}

export const MODAL_PRIMARY_BUTTON =
	"w-full rounded-2xl bg-neutral-900 px-5 py-3 text-sm font-medium text-white outline-none transition-colors hover:bg-neutral-800 focus-visible:ring-2 focus-visible:ring-black/60";

export const MODAL_SECONDARY_BUTTON =
	"w-full rounded-2xl border border-black/15 bg-white/50 px-5 py-3 text-sm font-medium text-neutral-900 outline-none transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-black/60";
