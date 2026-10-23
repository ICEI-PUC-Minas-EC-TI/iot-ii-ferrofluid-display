/** Parâmetros do visual do ferrofluido, compartilhados pelo display (DOM) e pelas imagens dos cards (SVG). */
export const FERROFLUID = {
	filterId: "ferrofluid-goo",
	/** Desfoque que funde os blobs vizinhos, proporcional ao lado da célula. */
	blurPerCell: 0.21,
	/** Limiar no alfa: transforma o desfoque numa mancha de borda nítida. */
	thresholdMatrix: "1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9",
	softBlur: 2.5,
	surfaceScale: 6,
	specularConstant: 0.8,
	specularExponent: 36,
	/** Maior que a célula (1), para os vizinhos se encostarem e o filtro fundi-los. */
	inkScale: 1.22,
} as const;

/** Espaço entre as células: mais estreito nas grades largas. */
export function pixelGap(cols: number): number {
	return cols > 20 ? 3 : 6;
}
