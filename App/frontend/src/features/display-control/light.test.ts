import { computeLight } from "./light";

const box = { width: 400, height: 200 };
const cell = 40;

describe("computeLight", () => {
	it("sem ponteiro, a luz repousa no centro, alta", () => {
		expect(computeLight(null, box, cell)).toEqual({ x: 200, y: 100, z: 240 });
	});

	it("com o ponteiro sobre a grade, a luz fica sobre ele, baixa", () => {
		expect(computeLight({ x: 100, y: 50 }, box, cell)).toEqual({
			x: 100,
			y: 50,
			z: 56,
		});
	});

	it("ponteiro fora da grade é limitado à borda", () => {
		expect(computeLight({ x: -5, y: 500 }, box, cell)).toEqual({
			x: 0,
			y: 200,
			z: 56,
		});
		expect(computeLight({ x: 900, y: -1 }, box, cell)).toEqual({
			x: 400,
			y: 0,
			z: 56,
		});
	});

	it("a altura acompanha o tamanho da célula", () => {
		expect(computeLight({ x: 0, y: 0 }, box, 20).z).toBe(28);
	});
});
