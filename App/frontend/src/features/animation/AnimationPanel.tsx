import { AnimatePresence, motion } from "motion/react";
import { useCallback } from "react";
import type { FrameAction } from "../display-control/frameReducer";
import { PixelGrid } from "../display-control/PixelGrid";
import type { SendStatus } from "../display-control/useSendFrame";
import { AnimationControls } from "./AnimationControls";
import { AnimationTimeline } from "./AnimationTimeline";
import type { AnimationAction, AnimationState } from "./animationReducer";
import { effectiveRepeat, maxFrames, timingIssue } from "./timing";
import { usePreview } from "./usePreview";

type AnimationPanelProps = {
	state: AnimationState;
	dispatch: (action: AnimationAction) => void;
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

const noop = () => {};

export function AnimationPanel({
	state,
	dispatch,
	status,
	onSend,
}: AnimationPanelProps) {
	const { frames, selected, frameMs, repeat } = state;
	const preview = usePreview(frames, frameMs, effectiveRepeat(repeat));
	const issue = timingIssue(frames.length, frameMs, repeat);

	// Na prévia o canvas é somente leitura.
	const editFrame = useCallback(
		(action: FrameAction) => dispatch({ type: "frame", action }),
		[dispatch],
	);
	const shown =
		preview.index !== null
			? (frames[preview.index] ?? frames[selected])
			: frames[selected];

	return (
		<div className="flex flex-col gap-5">
			<PixelGrid frame={shown} dispatch={preview.playing ? noop : editFrame} />
			<AnimationTimeline
				frames={frames}
				selected={selected}
				canAdd={frames.length < maxFrames(frameMs)}
				canRemove={frames.length > 1}
				onSelect={(index) => dispatch({ type: "select", index })}
				onAdd={() => dispatch({ type: "add" })}
				onRemove={() => dispatch({ type: "remove" })}
			/>
			<AnimationControls
				frames={frames}
				frameMs={frameMs}
				repeat={repeat}
				onFrameMs={(ms) => dispatch({ type: "setFrameMs", ms })}
				onRepeat={(next) => dispatch({ type: "setRepeat", repeat: next })}
			/>
			<div className="flex gap-3">
				<motion.button
					type="button"
					whileTap={{ scale: 0.97 }}
					className={`${BUTTON} border border-black/15 bg-white/50 text-neutral-900 hover:bg-white/70`}
					onClick={() => editFrame({ type: "clear" })}
				>
					Limpar quadro
				</motion.button>
				<motion.button
					type="button"
					whileTap={{ scale: 0.97 }}
					aria-disabled={issue !== null && !preview.playing}
					className={`${BUTTON} border border-black/15 bg-white/50 text-neutral-900 hover:bg-white/70 aria-disabled:opacity-60`}
					onClick={() => {
						if (preview.playing) preview.stop();
						else if (issue === null) preview.start();
					}}
				>
					{preview.playing ? "Parar" : "Prévia"}
				</motion.button>
				<motion.button
					type="button"
					whileTap={{ scale: 0.97 }}
					aria-disabled={status === "sending" || issue !== null}
					className={`${BUTTON} bg-neutral-900 text-white hover:bg-neutral-800 aria-disabled:opacity-70 ${status === "error" ? "ring-2 ring-red-500/70" : ""}`}
					// aria-disabled em vez de disabled: o botão desabilitado perderia o foco do teclado.
					onClick={() => status !== "sending" && issue === null && onSend()}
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
