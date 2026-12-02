import { motion } from "motion/react";
import { ACTION_BUTTON, SendButton } from "../../components/SendButton";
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
					className={`${ACTION_BUTTON} border border-black/15 bg-white/50 text-neutral-900 hover:bg-white/70`}
					onClick={() => dispatch({ type: "clear" })}
				>
					Limpar quadro
				</motion.button>
				<SendButton status={status} onSend={onSend} />
			</div>
		</div>
	);
}
