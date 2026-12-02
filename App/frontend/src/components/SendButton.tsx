import { AnimatePresence, motion } from "motion/react";
import type { SendStatus } from "../features/display-control/useSendFrame";

/** Estilo-base dos botões de ação das telas de envio. */
export const ACTION_BUTTON =
	"flex-1 rounded-2xl px-5 py-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-black/60";

const SEND_LABEL: Record<SendStatus, string> = {
	idle: "Enviar",
	sending: "Enviando…",
	success: "Enviado",
	error: "Falha ao enviar",
};

const ANNOUNCEMENT: Record<SendStatus, string> = {
	idle: "",
	sending: "Enviando…",
	success: "Enviado",
	error: "Falha ao enviar",
};

type SendButtonProps = {
	status: SendStatus;
	/** Bloqueio extra além do envio em curso (ex.: regra de tempo inválida). */
	blocked?: boolean;
	onSend: () => void;
};

export function SendButton({
	status,
	blocked = false,
	onSend,
}: SendButtonProps) {
	return (
		<>
			<motion.button
				type="button"
				whileTap={{ scale: 0.97 }}
				aria-disabled={status === "sending" || blocked}
				className={`${ACTION_BUTTON} bg-neutral-900 text-white hover:bg-neutral-800 aria-disabled:opacity-70 ${status === "error" ? "ring-2 ring-red-500/70" : ""}`}
				// aria-disabled em vez de disabled: o botão desabilitado perderia o foco do teclado.
				onClick={() => status !== "sending" && !blocked && onSend()}
			>
				<AnimatePresence mode="wait" initial={false}>
					<motion.span
						key={status}
						className="block"
						initial={{ opacity: 0, y: 6 }}
						animate={{ opacity: 1, y: 0 }}
						exit={{ opacity: 0, y: -6 }}
						transition={{ duration: 0.12 }}
					>
						{SEND_LABEL[status]}
					</motion.span>
				</AnimatePresence>
			</motion.button>
			<p role="status" aria-live="polite" className="sr-only">
				{ANNOUNCEMENT[status]}
			</p>
		</>
	);
}
