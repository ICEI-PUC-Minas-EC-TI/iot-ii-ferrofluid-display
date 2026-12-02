import { createFrame, type Frame, resizeFrame } from "../display-control/frame";
import {
	type FrameAction,
	frameReducer,
} from "../display-control/frameReducer";
import { MAX_TOTAL_MS, MIN_FRAME_MS, maxFrames, type Repeat } from "./timing";

export type AnimationState = {
	frames: Frame[];
	selected: number;
	frameMs: number;
	repeat: Repeat;
};

export type AnimationAction =
	| { type: "frame"; action: FrameAction }
	| { type: "add" }
	| { type: "remove" }
	| { type: "select"; index: number }
	| { type: "setFrameMs"; ms: number }
	| { type: "setRepeat"; repeat: Repeat }
	| { type: "resize"; rows: number; cols: number };

export function createAnimation(rows: number, cols: number): AnimationState {
	return {
		frames: [createFrame(rows, cols)],
		selected: 0,
		frameMs: 500,
		repeat: { loop: false, times: 2, untilLimit: false },
	};
}

export function animationReducer(
	state: AnimationState,
	action: AnimationAction,
): AnimationState {
	switch (action.type) {
		case "frame": {
			const atual = state.frames[state.selected];
			const novo = frameReducer(atual, action.action);
			if (novo === atual) return state;
			return {
				...state,
				frames: state.frames.map((f, i) => (i === state.selected ? novo : f)),
			};
		}
		case "add": {
			if (state.frames.length >= maxFrames(state.frameMs)) return state;
			const copia = state.frames[state.selected].map((linha) => [...linha]);
			const posicao = state.selected + 1;
			return {
				...state,
				frames: [
					...state.frames.slice(0, posicao),
					copia,
					...state.frames.slice(posicao),
				],
				selected: posicao,
			};
		}
		case "remove": {
			if (state.frames.length <= 1) return state;
			const frames = state.frames.filter((_, i) => i !== state.selected);
			return {
				...state,
				frames,
				selected: Math.min(state.selected, frames.length - 1),
			};
		}
		case "select":
			if (
				!Number.isInteger(action.index) ||
				action.index < 0 ||
				action.index >= state.frames.length ||
				action.index === state.selected
			)
				return state;
			return { ...state, selected: action.index };
		case "setFrameMs": {
			if (!Number.isFinite(action.ms)) return state;
			const ms = Math.min(
				MAX_TOTAL_MS,
				Math.max(MIN_FRAME_MS, Math.round(action.ms)),
			);
			return ms === state.frameMs ? state : { ...state, frameMs: ms };
		}
		case "setRepeat":
			return { ...state, repeat: action.repeat };
		case "resize":
			return {
				...state,
				frames: state.frames.map((f) =>
					resizeFrame(f, action.rows, action.cols),
				),
			};
	}
}
