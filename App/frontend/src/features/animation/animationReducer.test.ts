import { createFrame } from "../display-control/frame";
import { animationReducer, createAnimation } from "./animationReducer";
import { MAX_TOTAL_MS, MIN_FRAME_MS, maxFrames } from "./timing";

describe("createAnimation", () => {
	it("começa com 1 quadro vazio e os valores padrão", () => {
		const state = createAnimation(2, 3);
		expect(state.frames).toEqual([createFrame(2, 3)]);
		expect(state.selected).toBe(0);
		expect(state.frameMs).toBe(500);
		expect(state.repeat).toEqual({ loop: false, times: 2, untilLimit: false });
	});
});

describe("animationReducer", () => {
	it("add copia o selecionado, insere logo depois e seleciona o novo", () => {
		let state = createAnimation(2, 2);
		state = animationReducer(state, {
			type: "frame",
			action: { type: "toggle", row: 0, col: 0 },
		});
		state = animationReducer(state, { type: "add" });
		state = animationReducer(state, { type: "select", index: 0 });
		state = animationReducer(state, { type: "add" });
		expect(state.frames).toHaveLength(3);
		expect(state.selected).toBe(1);
		expect(state.frames[1]).toEqual(state.frames[0]);
		expect(state.frames[1]).not.toBe(state.frames[0]);
		expect(state.frames[1][0][0]).toBe(true);
	});

	it("add no máximo de quadros devolve o mesmo estado", () => {
		const base = createAnimation(1, 1);
		const cheio = {
			...base,
			frames: Array.from({ length: maxFrames(base.frameMs) }, () =>
				createFrame(1, 1),
			),
		};
		expect(animationReducer(cheio, { type: "add" })).toBe(cheio);
	});

	it("remove tira o selecionado e ajusta selected", () => {
		let state = createAnimation(1, 1);
		state = animationReducer(state, { type: "add" });
		state = animationReducer(state, { type: "add" });
		expect(state.selected).toBe(2);
		state = animationReducer(state, { type: "remove" });
		expect(state.frames).toHaveLength(2);
		expect(state.selected).toBe(1);
		state = animationReducer(state, { type: "select", index: 0 });
		state = animationReducer(state, { type: "remove" });
		expect(state.frames).toHaveLength(1);
		expect(state.selected).toBe(0);
	});

	it("remove com 1 quadro devolve o mesmo estado", () => {
		const state = createAnimation(1, 1);
		expect(animationReducer(state, { type: "remove" })).toBe(state);
	});

	it("select fora do intervalo é ignorado", () => {
		const state = createAnimation(1, 1);
		expect(animationReducer(state, { type: "select", index: 1 })).toBe(state);
		expect(animationReducer(state, { type: "select", index: -1 })).toBe(state);
		expect(animationReducer(state, { type: "select", index: 0.5 })).toBe(state);
	});

	it("frame altera só o quadro selecionado", () => {
		let state = createAnimation(2, 2);
		state = animationReducer(state, { type: "add" });
		const outro = state.frames[0];
		state = animationReducer(state, {
			type: "frame",
			action: { type: "toggle", row: 1, col: 1 },
		});
		expect(state.frames[1][1][1]).toBe(true);
		expect(state.frames[0]).toBe(outro);
	});

	it("setFrameMs limita a [MIN_FRAME_MS, MAX_TOTAL_MS]", () => {
		const state = createAnimation(1, 1);
		expect(animationReducer(state, { type: "setFrameMs", ms: 1 }).frameMs).toBe(
			MIN_FRAME_MS,
		);
		expect(
			animationReducer(state, { type: "setFrameMs", ms: 10 ** 9 }).frameMs,
		).toBe(MAX_TOTAL_MS);
		expect(
			animationReducer(state, { type: "setFrameMs", ms: 800 }).frameMs,
		).toBe(800);
	});

	it("setFrameMs arredonda valores não inteiros", () => {
		const state = createAnimation(1, 1);
		expect(
			animationReducer(state, { type: "setFrameMs", ms: 250.5 }).frameMs,
		).toBe(251);
	});

	it("setFrameMs com NaN ou infinito devolve o mesmo estado", () => {
		const state = createAnimation(1, 1);
		expect(
			animationReducer(state, { type: "setFrameMs", ms: Number.NaN }),
		).toBe(state);
		expect(
			animationReducer(state, {
				type: "setFrameMs",
				ms: Number.POSITIVE_INFINITY,
			}),
		).toBe(state);
	});

	it("setFrameMs com o valor atual devolve o mesmo estado", () => {
		const state = createAnimation(1, 1);
		expect(
			animationReducer(state, { type: "setFrameMs", ms: state.frameMs }),
		).toBe(state);
	});

	it("setRepeat troca a repetição", () => {
		const state = createAnimation(1, 1);
		const repeat = { loop: true, times: 4, untilLimit: false };
		expect(animationReducer(state, { type: "setRepeat", repeat }).repeat).toBe(
			repeat,
		);
	});

	it("resize redimensiona todos os quadros", () => {
		let state = createAnimation(2, 2);
		state = animationReducer(state, { type: "add" });
		state = animationReducer(state, { type: "resize", rows: 3, cols: 4 });
		for (const frame of state.frames) {
			expect(frame).toHaveLength(3);
			expect(frame[0]).toHaveLength(4);
		}
	});

	it("não altera o estado original (imutável)", () => {
		const state = createAnimation(2, 2);
		const copia = structuredClone(state);
		animationReducer(state, { type: "add" });
		animationReducer(state, {
			type: "frame",
			action: { type: "toggle", row: 0, col: 0 },
		});
		animationReducer(state, { type: "resize", rows: 3, cols: 3 });
		animationReducer(state, { type: "setFrameMs", ms: 900 });
		expect(state).toEqual(copia);
	});
});
