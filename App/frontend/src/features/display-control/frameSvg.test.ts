import { createFrame } from "./frame";
import { frameSvgAspectRatio, frameToSvg, frameToSvgUrl } from "./frameSvg";

const count = (text: string, pattern: RegExp) =>
	(text.match(pattern) ?? []).length;

function quadro() {
	const frame = createFrame(3, 4);
	frame[0][0] = true;
	frame[1][2] = true;
	frame[2][3] = true;
	return frame;
}

describe("frameToSvg", () => {
	it("desenha uma célula por pixel e uma gota só nos pixels ligados", () => {
		const svg = frameToSvg(quadro());
		expect(count(svg, /<rect class="cell"/g)).toBe(12);
		expect(count(svg, /<circle/g)).toBe(3);
	});

	it("quadro apagado não tem gotas", () => {
		expect(count(frameToSvg(createFrame(2, 2)), /<circle/g)).toBe(0);
	});

	it("usa o filtro do ferrofluido com o limiar e a luz de repouso", () => {
		const svg = frameToSvg(quadro());
		expect(svg).toContain('id="ferrofluid-goo"');
		expect(svg).toContain("<feSpecularLighting");
		expect(svg).toContain("0 0 0 22 -9");
		expect(svg).toContain("<fePointLight");
	});

	it("o desfoque acompanha o tamanho da célula", () => {
		const [grande, pequena] = [createFrame(2, 2), createFrame(2, 40)].map((f) =>
			frameToSvg(f),
		);
		const sigma = (svg: string) =>
			Number(
				/<feGaussianBlur in="SourceGraphic" stdDeviation="([\d.]+)"/.exec(
					svg,
				)?.[1],
			);
		expect(sigma(grande)).toBeGreaterThan(sigma(pequena));
	});

	it("a proporção pedida estica a tela sem cortar o quadro", () => {
		const svg = frameToSvg(quadro(), { aspectRatio: 1 });
		const [w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/
			.exec(svg)
			?.slice(1)
			.map(Number) ?? [0, 0];
		expect(w / h).toBeCloseTo(1, 2);
		const natural = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(
			frameToSvg(quadro()),
		);
		expect(w).toBeGreaterThanOrEqual(Number(natural?.[1]));
		expect(h).toBeGreaterThanOrEqual(Number(natural?.[2]));
	});
});

describe("frameToSvgUrl", () => {
	it("devolve um data URL do SVG", () => {
		const url = frameToSvgUrl(quadro());
		expect(url.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);
		expect(decodeURIComponent(url.split(",")[1])).toBe(frameToSvg(quadro()));
	});
});

describe("frameSvgAspectRatio", () => {
	it("bate com a proporção natural da imagem gerada", () => {
		const svg = frameToSvg(createFrame(9, 16));
		const [w, h] = (/viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg) ?? [])
			.slice(1)
			.map(Number);
		expect(frameSvgAspectRatio(9, 16)).toBeCloseTo(w / h, 2);
	});
});
