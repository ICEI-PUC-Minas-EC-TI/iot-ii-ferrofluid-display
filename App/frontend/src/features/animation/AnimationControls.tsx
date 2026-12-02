import { useState } from "react";
import { Checkbox } from "../../components/Checkbox";
import { TextField } from "../../components/TextField";
import type { Frame } from "../display-control/frame";
import {
	effectiveRepeat,
	MAX_TOTAL_MS,
	MIN_FRAME_MS,
	maxTimes,
	type Repeat,
	timingIssue,
	totalMs,
} from "./timing";

type AnimationControlsProps = {
	frames: Frame[];
	frameMs: number;
	repeat: Repeat;
	onFrameMs: (ms: number) => void;
	onRepeat: (repeat: Repeat) => void;
};

const formatSeconds = (ms: number) =>
	`${+(ms / 1000).toFixed(1)}`.replace(".", ",");

export function AnimationControls({
	frames,
	frameMs,
	repeat,
	onFrameMs,
	onRepeat,
}: AnimationControlsProps) {
	// Texto digitado enquanto o campo está em edição; null = mostra o valor do estado.
	const [seconds, setSeconds] = useState<string | null>(null);
	const [times, setTimes] = useState<string | null>(null);
	const limit = maxTimes(frames.length, frameMs);
	const issue = timingIssue(frames.length, frameMs, repeat);
	const total = totalMs(frames.length, frameMs, effectiveRepeat(repeat));

	function changeSeconds(text: string) {
		setSeconds(text);
		const value = Number(text);
		if (text.trim() === "" || !Number.isFinite(value) || value <= 0) return;
		onFrameMs(Math.round(value * 1000));
	}

	function changeTimes(text: string) {
		setTimes(text);
		const value = Number(text);
		if (text.trim() === "" || !Number.isFinite(value)) return;
		const next = Math.min(limit, Math.max(1, Math.floor(value)));
		onRepeat({ ...repeat, times: next });
	}

	return (
		<div className="flex flex-col gap-4">
			<TextField
				label="Duração por quadro (s)"
				type="number"
				inputMode="decimal"
				min={MIN_FRAME_MS / 1000}
				max={MAX_TOTAL_MS / 1000}
				step={0.1}
				value={seconds ?? frameMs / 1000}
				onChange={(e) => changeSeconds(e.target.value)}
				onBlur={() => setSeconds(null)}
			/>
			<Checkbox
				label="Repetir"
				checked={repeat.loop}
				onChange={(e) => onRepeat({ ...repeat, loop: e.target.checked })}
			/>
			{repeat.loop && (
				<>
					<TextField
						label="Número de repetições"
						type="number"
						inputMode="numeric"
						min={1}
						max={limit}
						step={1}
						disabled={repeat.untilLimit}
						value={times ?? repeat.times}
						onChange={(e) => changeTimes(e.target.value)}
						onBlur={() => setTimes(null)}
					/>
					<Checkbox
						label="Até o limite de 30 s"
						checked={repeat.untilLimit}
						onChange={(e) =>
							onRepeat({ ...repeat, untilLimit: e.target.checked })
						}
					/>
				</>
			)}
			<p className="text-sm text-neutral-800">
				{`${formatSeconds(total)} s de ${MAX_TOTAL_MS / 1000} s`}
			</p>
			{issue && (
				<p role="alert" className="text-sm text-red-700">
					{issue}
				</p>
			)}
		</div>
	);
}
