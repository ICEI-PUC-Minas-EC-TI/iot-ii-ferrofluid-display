import {
	clampDimension,
	loadSettings,
	STORAGE_KEY,
	saveSettings,
} from "./settings";

beforeEach(() => {
	localStorage.clear();
	vi.restoreAllMocks();
});

describe("clampDimension", () => {
	it("limita ao mínimo e ao máximo", () => {
		expect(clampDimension(0, 9)).toBe(1);
		expect(clampDimension(99, 9)).toBe(32);
	});

	it("usa o fallback para valores não finitos", () => {
		expect(clampDimension(Number.NaN, 9)).toBe(9);
		expect(clampDimension(Number.POSITIVE_INFINITY, 9)).toBe(9);
	});

	it("trunca para inteiro", () => {
		expect(clampDimension(7.9, 9)).toBe(7);
	});
});

describe("loadSettings", () => {
	it("devolve o padrão sem nada salvo", () => {
		expect(loadSettings()).toEqual({ rows: 9, cols: 16 });
	});

	it("devolve o padrão com JSON inválido", () => {
		localStorage.setItem(STORAGE_KEY, "{oops");
		expect(loadSettings()).toEqual({ rows: 9, cols: 16 });
	});

	it("limita valores fora do limite e usa o padrão em campos inválidos", () => {
		localStorage.setItem(STORAGE_KEY, '{"rows":99,"cols":"x"}');
		expect(loadSettings()).toEqual({ rows: 32, cols: 16 });
	});

	it("devolve o padrão quando o storage lança", () => {
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
			throw new Error("bloqueado");
		});
		expect(loadSettings()).toEqual({ rows: 9, cols: 16 });
	});
});

describe("saveSettings", () => {
	it("persiste e recarrega", () => {
		saveSettings({ rows: 5, cols: 7 });
		expect(loadSettings()).toEqual({ rows: 5, cols: 7 });
	});

	it("não lança quando o storage lança", () => {
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new Error("cheio");
		});
		expect(() => saveSettings({ rows: 5, cols: 7 })).not.toThrow();
	});
});
