export type Light = { x: number; y: number; z: number };
type Point = { x: number; y: number };
type Box = { width: number; height: number };

// Alturas em múltiplos do lado da célula: baixa = brilho concentrado sob o ponteiro; alta = brilho suave em repouso.
const NEAR_HEIGHT = 1.4;
const REST_HEIGHT = 6;

/** Posição da luz pontual do ferrofluido, em px relativos ao canto da grade. */
export function computeLight(
	pointer: Point | null,
	box: Box,
	cell: number,
): Light {
	if (!pointer)
		return { x: box.width / 2, y: box.height / 2, z: REST_HEIGHT * cell };
	return {
		x: Math.min(box.width, Math.max(0, pointer.x)),
		y: Math.min(box.height, Math.max(0, pointer.y)),
		z: NEAR_HEIGHT * cell,
	};
}
