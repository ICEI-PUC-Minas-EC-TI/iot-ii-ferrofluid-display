import {
	effectiveRepeat,
	MAX_TOTAL_MS,
	MIN_FRAME_MS,
	maxFrames,
	maxTimes,
	previewSteps,
	timingIssue,
	totalMs,
} from "./timing";

const semLoop = { loop: false, times: 5, untilLimit: false };
const comLoop = { loop: true, times: 3, untilLimit: false };
const ateLimite = { loop: true, times: 3, untilLimit: true };

describe("effectiveRepeat", () => {
	it("sem repetir vale 1, mesmo com times e untilLimit", () => {
		expect(effectiveRepeat(semLoop)).toBe(1);
		expect(effectiveRepeat({ ...ateLimite, loop: false })).toBe(1);
	});

	it("repetindo vale times", () => {
		expect(effectiveRepeat(comLoop)).toBe(3);
	});

	it("até o limite vale null", () => {
		expect(effectiveRepeat(ateLimite)).toBeNull();
	});
});

describe("maxFrames e maxTimes", () => {
	it("maxFrames divide o teto pela duração do quadro", () => {
		expect(maxFrames(500)).toBe(60);
		expect(maxFrames(MIN_FRAME_MS)).toBe(MAX_TOTAL_MS / MIN_FRAME_MS);
	});

	it("maxTimes divide o teto pela volta", () => {
		expect(maxTimes(2, 500)).toBe(30);
		expect(maxTimes(60, 500)).toBe(1);
	});

	it("maxTimes nunca é menor que 1", () => {
		expect(maxTimes(100, 500)).toBe(1);
	});
});

describe("totalMs", () => {
	it("até o limite é MAX_TOTAL_MS", () => {
		expect(totalMs(3, 500, null)).toBe(MAX_TOTAL_MS);
	});

	it("repetição finita pequena é quadros × duração × repetições", () => {
		expect(totalMs(3, 500, 2)).toBe(3000);
	});

	it("aplica o teto de 30 s", () => {
		expect(totalMs(60, 500, 5)).toBe(MAX_TOTAL_MS);
	});
});

describe("timingIssue", () => {
	it("devolve null para uma configuração válida", () => {
		expect(timingIssue(3, 500, comLoop)).toBeNull();
		expect(timingIssue(3, 500, ateLimite)).toBeNull();
		expect(timingIssue(60, 500, semLoop)).toBeNull();
	});

	it("rejeita duração do quadro fora dos limites", () => {
		expect(timingIssue(1, MIN_FRAME_MS - 1, semLoop)).toMatch(/quadro/i);
		expect(timingIssue(1, MAX_TOTAL_MS + 1, semLoop)).toMatch(/quadro/i);
	});

	it("rejeita volta única acima de 30 s", () => {
		expect(timingIssue(61, 500, semLoop)).toMatch(/30 s/);
	});

	it("rejeita repetição que passa de 30 s", () => {
		expect(timingIssue(10, 500, { ...comLoop, times: 7 })).toMatch(/30 s/);
	});

	it("aceita os limites exatos da duração do quadro", () => {
		expect(timingIssue(1, MIN_FRAME_MS, semLoop)).toBeNull();
		expect(timingIssue(1, MAX_TOTAL_MS, semLoop)).toBeNull();
	});

	it("rejeita repetições que não são inteiro maior ou igual a 1", () => {
		for (const times of [0, 2.5, Number.NaN, -1]) {
			expect(timingIssue(2, 500, { ...comLoop, times })).toMatch(/repetições/i);
		}
	});

	it("rejeita duração do quadro e número de quadros não inteiros", () => {
		expect(timingIssue(2, 250.5, semLoop)).toMatch(/inteir/i);
		expect(timingIssue(2, Number.NaN, semLoop)).toMatch(/inteir/i);
		expect(timingIssue(1.5, 500, semLoop)).toMatch(/inteir/i);
		expect(timingIssue(0, 500, semLoop)).toMatch(/quadros/i);
	});

	it("aceita repetição que fecha exatamente 30 s", () => {
		expect(timingIssue(10, 500, { ...comLoop, times: 6 })).toBeNull();
	});
});

describe("previewSteps", () => {
	it("entradas inválidas devolvem [] sem entrar em laço", () => {
		expect(previewSteps(2, 0, null)).toEqual([]);
		expect(previewSteps(2, -5, null)).toEqual([]);
		expect(previewSteps(2, Number.NaN, null)).toEqual([]);
		expect(previewSteps(2, 1.5, null)).toEqual([]);
		expect(previewSteps(0, 500, null)).toEqual([]);
		expect(previewSteps(1.5, 500, 2)).toEqual([]);
	});

	it("2 quadros × 2 repetições percorre 0,1,0,1", () => {
		const steps = previewSteps(2, 500, 2);
		expect(steps.map((s) => s.index)).toEqual([0, 1, 0, 1]);
		expect(steps.every((s) => s.ms === 500)).toBe(true);
	});

	it("com null fecha exatamente MAX_TOTAL_MS, cortando o último passo", () => {
		const steps = previewSteps(3, 700, null);
		const soma = steps.reduce((acc, s) => acc + s.ms, 0);
		expect(soma).toBe(MAX_TOTAL_MS);
		expect(steps.at(-1)?.ms).toBeLessThan(700);
		expect(steps.slice(0, 4).map((s) => s.index)).toEqual([0, 1, 2, 0]);
	});

	it("1 quadro com repetição finita tem um passo por repetição", () => {
		expect(previewSteps(1, 1000, 3)).toEqual([
			{ index: 0, ms: 1000 },
			{ index: 0, ms: 1000 },
			{ index: 0, ms: 1000 },
		]);
	});

	it("1 quadro sem repetir tem um único passo", () => {
		expect(previewSteps(1, 500, 1)).toEqual([{ index: 0, ms: 500 }]);
	});

	it("corta o último passo quando a repetição passa do teto", () => {
		const steps = previewSteps(60, 500, 2);
		expect(steps.reduce((acc, s) => acc + s.ms, 0)).toBe(MAX_TOTAL_MS);
	});
});
