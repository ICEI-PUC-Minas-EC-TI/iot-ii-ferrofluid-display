import { createFrame, resizeFrame } from "./frame";

describe("createFrame", () => {
	it("cria quadro com todos os pixels desligados", () => {
		expect(createFrame(2, 3)).toEqual([
			[false, false, false],
			[false, false, false],
		]);
	});
});

describe("resizeFrame", () => {
	const frame = [
		[true, false],
		[false, true],
	];

	it("completa com desligado ao crescer", () => {
		expect(resizeFrame(frame, 3, 3)).toEqual([
			[true, false, false],
			[false, true, false],
			[false, false, false],
		]);
	});

	it("corta ao diminuir", () => {
		expect(resizeFrame(frame, 1, 1)).toEqual([[true]]);
	});

	it("não restaura o que foi cortado ao voltar ao tamanho original", () => {
		const menor = resizeFrame(frame, 1, 1);
		expect(resizeFrame(menor, 2, 2)).toEqual([
			[true, false],
			[false, false],
		]);
	});
});
