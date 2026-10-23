import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { GlassSurface } from "./GlassSurface";

type ErrorModalProps = {
	/** Mensagem já traduzida; `null` mantém o modal fechado. */
	message: string | null;
	onClose: () => void;
};

export function ErrorModal({ message, onClose }: ErrorModalProps) {
	const closeRef = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (message === null) return;
		closeRef.current?.focus();
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") onClose();
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [message, onClose]);

	return (
		<AnimatePresence>
			{message !== null && (
				<motion.div
					key="error-modal"
					className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4"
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
						className="absolute inset-0 cursor-default"
					/>
					<div
						role="alertdialog"
						aria-modal="true"
						aria-labelledby="error-modal-title"
						aria-describedby="error-modal-message"
						className="relative w-full max-w-sm"
					>
						<GlassSurface>
							<div className="flex flex-col gap-4">
								<h2
									id="error-modal-title"
									className="text-lg font-semibold tracking-tight"
								>
									Algo deu errado
								</h2>
								<p id="error-modal-message" className="text-sm text-red-700">
									{message}
								</p>
								<button
									ref={closeRef}
									type="button"
									onClick={onClose}
									className="w-full rounded-2xl bg-neutral-900 px-5 py-3 text-sm font-medium text-white outline-none transition-colors hover:bg-neutral-800 focus-visible:ring-2 focus-visible:ring-black/60"
								>
									Fechar
								</button>
							</div>
						</GlassSurface>
					</div>
				</motion.div>
			)}
		</AnimatePresence>
	);
}
