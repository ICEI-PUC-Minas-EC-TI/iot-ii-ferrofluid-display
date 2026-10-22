import { AnimatePresence, motion } from "motion/react";
import type { Frame } from "./frame";
import type { FrameAction } from "./frameReducer";
import { PixelGrid } from "./PixelGrid";
import type { SendStatus } from "./useSendFrame";

type DisplayControlProps = {
	frame: Frame;
	dispatch: (action: FrameAction) => void;
	status: SendStatus;
	onSend: () => void;
};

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

const BUTTON =
	"flex-1 rounded-2xl px-5 py-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-black/60";

export function DisplayControl({
	frame,
	dispatch,
	status,
	onSend,
}: DisplayControlProps) {
	return (
		<div className="flex flex-col gap-5">
			<PixelGrid frame={frame} dispatch={dispatch} />
			<div className="flex gap-3">
				<motion.button
					type="button"
					whileTap={{ scale: 0.97 }}
					className={`${BUTTON} border border-black/15 bg-white/50 text-neutral-900 hover:bg-white/70`}
					onClick={() => dispatch({ type: "clear" })}
				>
					Limpar quadro
				</motion.button>
				<motion.button
					type="button"
					whileTap={{ scale: 0.97 }}
					aria-disabled={status === "sending"}
					className={`${BUTTON} bg-neutral-900 text-white hover:bg-neutral-800 aria-disabled:opacity-70 ${status === "error" ? "ring-2 ring-red-500/70" : ""}`}
					// aria-disabled em vez de disabled: o botão desabilitado perderia o foco do teclado.
					onClick={() => status !== "sending" && onSend()}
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
			</div>
			<p role="status" aria-live="polite" className="sr-only">
				{ANNOUNCEMENT[status]}
			</p>
		</div>
	);
}
