import { createFrame } from "./frame";
import { frameReducer } from "./frameReducer";

describe("frameReducer", () => {
	it("toggle liga e desliga o mesmo pixel", () => {
		const ligado = frameReducer(createFrame(2, 2), {
			type: "toggle",
			row: 0,
			col: 1,
		});
		expect(ligado[0][1]).toBe(true);
		const desligado = frameReducer(ligado, { type: "toggle", row: 0, col: 1 });
		expect(desligado[0][1]).toBe(false);
	});

	it("set com o mesmo valor devolve a mesma referência", () => {
		const frame = frameReducer(createFrame(2, 2), {
			type: "set",
			row: 0,
			col: 0,
			value: true,
		});
		expect(
			frameReducer(frame, { type: "set", row: 0, col: 0, value: true }),
		).toBe(frame);
	});

	it("não altera o quadro original (imutável)", () => {
		const frame = createFrame(2, 2);
		frameReducer(frame, { type: "toggle", row: 0, col: 0 });
		expect(frame[0][0]).toBe(false);
	});

	it("índice fora da grade devolve a mesma referência", () => {
		const frame = createFrame(2, 2);
		expect(frameReducer(frame, { type: "toggle", row: 5, col: 0 })).toBe(frame);
		expect(frameReducer(frame, { type: "toggle", row: -1, col: 0 })).toBe(
			frame,
		);
		expect(
			frameReducer(frame, { type: "set", row: 0, col: 9, value: true }),
		).toBe(frame);
	});

	it("clear mantém as dimensões e desliga tudo", () => {
		let frame = createFrame(3, 4);
		frame = frameReducer(frame, { type: "set", row: 2, col: 3, value: true });
		expect(frameReducer(frame, { type: "clear" })).toEqual(createFrame(3, 4));
	});

	it("resize preserva a área comum", () => {
		const frame = frameReducer(createFrame(2, 2), {
			type: "set",
			row: 1,
			col: 1,
			value: true,
		});
		expect(
			frameReducer(frame, { type: "resize", rows: 3, cols: 3 })[1][1],
		).toBe(true);
	});

	it("load troca o quadro inteiro, inclusive o tamanho", () => {
		const carregado = [[true, false, true]];
		expect(
			frameReducer(createFrame(2, 2), { type: "load", frame: carregado }),
		).toBe(carregado);
	});
});
