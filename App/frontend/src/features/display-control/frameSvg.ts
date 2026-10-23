import { FERROFLUID, pixelGap } from "./ferrofluid";
import type { Frame } from "./frame";
import { computeLight } from "./light";

/** Largura da grade do display na tela (painel de `max-w-3xl` menos o preenchimento); o filtro assume esta escala. */
const BOARD_WIDTH = 680;
/** Folga do painel de vidro em volta da grade. */
const PAD = 24;
const CELL_RADIUS = 6;

type Options = {
	/** Largura ÷ altura da imagem; o quadro fica centralizado, sem ser cortado. */
	aspectRatio?: number;
};

const num = (value: number) => +value.toFixed(2);

/** Medidas da grade na tela: lado da célula e tamanho do tabuleiro, em px. */
function geometry(rows: number, cols: number) {
	const gap = pixelGap(cols);
	const cell = (BOARD_WIDTH - gap * (cols - 1)) / cols;
	return {
		gap,
		cell,
		boardW: BOARD_WIDTH,
		boardH: rows * cell + gap * (rows - 1),
	};
}

/** Largura ÷ altura natural da imagem de um quadro `rows`×`cols`. */
export function frameSvgAspectRatio(rows: number, cols: number): number {
	const { boardW, boardH } = geometry(rows, cols);
	return (boardW + PAD * 2) / (boardH + PAD * 2);
}

/**
 * Imagem estática do quadro, com o visual do display: mesmas células, gotas e filtro do ferrofluido
 * (`FerrofluidFilter`), com a luz na posição de repouso. Não tem a oscilação nem a luz que segue o ponteiro.
 */
export function frameToSvg(frame: Frame, options: Options = {}): string {
	const rows = frame.length;
	const cols = frame[0]?.length ?? 0;
	const { gap, cell, boardW, boardH } = geometry(rows, cols);

	let width = boardW + PAD * 2;
	let height = boardH + PAD * 2;
	if (options.aspectRatio) {
		if (width / height > options.aspectRatio)
			height = width / options.aspectRatio;
		else width = height * options.aspectRatio;
	}
	const ox = (width - boardW) / 2;
	const oy = (height - boardH) / 2;

	const light = computeLight(null, { width: boardW, height: boardH }, cell);
	const blur = num(cell * FERROFLUID.blurPerCell);

	const cells: string[] = [];
	const ink: string[] = [];
	frame.forEach((line, row) => {
		line.forEach((on, col) => {
			const x = ox + col * (cell + gap);
			const y = oy + row * (cell + gap);
			// A borda de 1px do botão fica por dentro da célula, como no CSS.
			cells.push(
				`<rect class="cell" x="${num(x + 0.5)}" y="${num(y + 0.5)}" width="${num(cell - 1)}" height="${num(cell - 1)}" rx="${CELL_RADIUS}" fill="#fafafa" stroke="rgba(0,0,0,0.15)"/>`,
			);
			if (on)
				ink.push(
					`<circle cx="${num(x + cell / 2)}" cy="${num(y + cell / 2)}" r="${num((cell / 2) * FERROFLUID.inkScale)}" fill="url(#ink)"/>`,
				);
		});
	});

	return [
		`<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}" height="${num(height)}" viewBox="0 0 ${num(width)} ${num(height)}">`,
		"<defs>",
		`<radialGradient id="ink" cx="0.5" cy="0.55" r="0.743"><stop offset="0" stop-color="#1c1c1e"/><stop offset="0.78" stop-color="#000"/></radialGradient>`,
		`<filter id="${FERROFLUID.filterId}" filterUnits="userSpaceOnUse" x="${num(ox - boardW * 0.05)}" y="${num(oy - boardH * 0.05)}" width="${num(boardW * 1.1)}" height="${num(boardH * 1.1)}" color-interpolation-filters="sRGB">`,
		`<feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="blur"/>`,
		`<feColorMatrix in="blur" type="matrix" values="${FERROFLUID.thresholdMatrix}" result="goo"/>`,
		`<feGaussianBlur in="goo" stdDeviation="${FERROFLUID.softBlur}" result="soft"/>`,
		`<feSpecularLighting in="soft" surfaceScale="${FERROFLUID.surfaceScale}" specularConstant="${FERROFLUID.specularConstant}" specularExponent="${FERROFLUID.specularExponent}" lighting-color="#ffffff" result="spec"><fePointLight x="${num(ox + light.x)}" y="${num(oy + light.y)}" z="${num(light.z)}"/></feSpecularLighting>`,
		`<feComposite in="spec" in2="goo" operator="in" result="specIn"/>`,
		`<feComposite in="goo" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/>`,
		"</filter>",
		"</defs>",
		`<rect width="${num(width)}" height="${num(height)}" rx="${PAD}" fill="#ffffff" fill-opacity="0.35"/>`,
		...cells,
		`<g filter="url(#${FERROFLUID.filterId})">${ink.join("")}</g>`,
		"</svg>",
	].join("");
}

export function frameToSvgUrl(frame: Frame, options?: Options): string {
	return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(frameToSvg(frame, options))}`;
}
