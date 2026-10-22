import { fireEvent, render, screen } from "@testing-library/react";
import { createFrame } from "./frame";
import { PixelGrid } from "./PixelGrid";

function setup(frame = createFrame(2, 3)) {
	const dispatch = vi.fn();
	render(<PixelGrid frame={frame} dispatch={dispatch} />);
	const pixel = (row: number, col: number) =>
		screen.getByRole("button", {
			name: `Pixel linha ${row + 1}, coluna ${col + 1}`,
		});
	return { dispatch, pixel };
}

describe("PixelGrid", () => {
	it("renderiza um botão por pixel, todos desligados", () => {
		setup();
		const botoes = screen.getAllByRole("button");
		expect(botoes).toHaveLength(6);
		for (const botao of botoes)
			expect(botao).toHaveAttribute("aria-pressed", "false");
	});

	it("pointerdown liga o pixel", () => {
		const { dispatch, pixel } = setup();
		fireEvent.pointerDown(pixel(0, 1));
		expect(dispatch).toHaveBeenCalledWith({
			type: "set",
			row: 0,
			col: 1,
			value: true,
		});
	});

	it("pointerdown num pixel ligado desliga", () => {
		const frame = createFrame(2, 3);
		frame[0][0] = true;
		const { dispatch, pixel } = setup(frame);
		fireEvent.pointerDown(pixel(0, 0));
		expect(dispatch).toHaveBeenCalledWith({
			type: "set",
			row: 0,
			col: 0,
			value: false,
		});
	});

	it("arrastar pinta os pixels atravessados com o mesmo valor", () => {
		const { dispatch, pixel } = setup();
		fireEvent.pointerDown(pixel(0, 0));
		fireEvent.pointerEnter(pixel(0, 1));
		fireEvent.pointerEnter(pixel(1, 1));
		expect(dispatch).toHaveBeenCalledTimes(3);
		expect(dispatch).toHaveBeenLastCalledWith({
			type: "set",
			row: 1,
			col: 1,
			value: true,
		});
	});

	it("pointerenter sem pointerdown não faz nada", () => {
		const { dispatch, pixel } = setup();
		fireEvent.pointerEnter(pixel(0, 1));
		expect(dispatch).not.toHaveBeenCalled();
	});

	it("soltar o ponteiro fora da grade encerra a pintura", () => {
		const { dispatch, pixel } = setup();
		fireEvent.pointerDown(pixel(0, 0));
		fireEvent.pointerUp(window);
		fireEvent.pointerEnter(pixel(0, 1));
		expect(dispatch).toHaveBeenCalledTimes(1);
	});

	it("click de teclado (detail 0) alterna; click de mouse (detail 1) é ignorado", () => {
		const { dispatch, pixel } = setup();
		fireEvent.click(pixel(0, 2), { detail: 1 });
		expect(dispatch).not.toHaveBeenCalled();
		fireEvent.click(pixel(0, 2), { detail: 0 });
		expect(dispatch).toHaveBeenCalledWith({ type: "toggle", row: 0, col: 2 });
	});

	it("só um pixel é parada de Tab (roving tabindex)", () => {
		setup();
		const paradas = screen
			.getAllByRole("button")
			.filter((b) => b.getAttribute("tabindex") === "0");
		expect(paradas).toHaveLength(1);
		expect(paradas[0]).toHaveAccessibleName("Pixel linha 1, coluna 1");
	});

	it("setas movem o foco entre os pixels e respeitam as bordas", () => {
		const { pixel } = setup();
		fireEvent.keyDown(pixel(0, 0), { key: "ArrowRight" });
		expect(pixel(0, 1)).toHaveFocus();
		expect(pixel(0, 1)).toHaveAttribute("tabindex", "0");
		expect(pixel(0, 0)).toHaveAttribute("tabindex", "-1");
		fireEvent.keyDown(pixel(0, 1), { key: "ArrowDown" });
		expect(pixel(1, 1)).toHaveFocus();
		fireEvent.keyDown(pixel(1, 1), { key: "ArrowDown" });
		expect(pixel(1, 1)).toHaveFocus();
		fireEvent.keyDown(pixel(1, 1), { key: "ArrowUp" });
		fireEvent.keyDown(pixel(0, 1), { key: "ArrowUp" });
		expect(pixel(0, 1)).toHaveFocus();
		fireEvent.keyDown(pixel(0, 1), { key: "ArrowLeft" });
		fireEvent.keyDown(pixel(0, 0), { key: "ArrowLeft" });
		expect(pixel(0, 0)).toHaveFocus();
	});
});
