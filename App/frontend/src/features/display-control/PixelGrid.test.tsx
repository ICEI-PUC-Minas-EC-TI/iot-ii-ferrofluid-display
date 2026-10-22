import { act, fireEvent, render, screen } from "@testing-library/react";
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

describe("PixelGrid: ferrofluido", () => {
	const light = (container: HTMLElement) =>
		container.querySelector("#ferrofluid-light") as Element;

	beforeEach(() => {
		vi.useFakeTimers({
			toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
		});
		vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
			function (this: Element) {
				const tile = this.tagName === "BUTTON";
				return {
					left: 10,
					top: 20,
					width: tile ? 40 : 400,
					height: tile ? 40 : 200,
				} as DOMRect;
			},
		);
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("em repouso a luz fica no centro da grade, alta, e o desfoque acompanha a célula", () => {
		const { container } = render(
			<PixelGrid frame={createFrame(5, 10)} dispatch={vi.fn()} />,
		);
		act(() => vi.advanceTimersByTime(20));
		const l = light(container);
		expect([
			l.getAttribute("x"),
			l.getAttribute("y"),
			l.getAttribute("z"),
		]).toEqual(["200", "100", "240"]);
		expect(container.querySelector("#ferrofluid-blur")).toHaveAttribute(
			"stdDeviation",
			"8.4",
		);
	});

	it("a luz segue o ponteiro, em coordenadas relativas à grade, e volta ao centro ao sair", () => {
		const { container } = render(
			<PixelGrid frame={createFrame(5, 10)} dispatch={vi.fn()} />,
		);
		const board = container.firstElementChild as Element;
		fireEvent.pointerMove(board, { clientX: 110, clientY: 70 });
		act(() => vi.advanceTimersByTime(20));
		const l = light(container);
		expect([
			l.getAttribute("x"),
			l.getAttribute("y"),
			l.getAttribute("z"),
		]).toEqual(["100", "50", "56"]);
		fireEvent.pointerLeave(board);
		act(() => vi.advanceTimersByTime(20));
		expect([
			l.getAttribute("x"),
			l.getAttribute("y"),
			l.getAttribute("z"),
		]).toEqual(["200", "100", "240"]);
	});

	it("vários movimentos no mesmo frame resultam numa única atualização", () => {
		const { container } = render(
			<PixelGrid frame={createFrame(5, 10)} dispatch={vi.fn()} />,
		);
		const board = container.firstElementChild as Element;
		const set = vi.spyOn(light(container), "setAttribute");
		fireEvent.pointerMove(board, { clientX: 60, clientY: 60 });
		fireEvent.pointerMove(board, { clientX: 110, clientY: 70 });
		act(() => vi.advanceTimersByTime(20));
		expect(set.mock.calls.filter(([name]) => name === "x")).toHaveLength(1);
		expect(light(container).getAttribute("x")).toBe("100");
	});

	it("a oscilação das formas só roda com o mouse sobre a grade (em repouso não gasta o filtro)", () => {
		const { container } = render(
			<PixelGrid frame={createFrame(5, 10)} dispatch={vi.fn()} />,
		);
		const board = container.firstElementChild as Element;
		expect(board).not.toHaveAttribute("data-hover", "true");
		fireEvent.pointerMove(board, { clientX: 110, clientY: 70 });
		expect(board).toHaveAttribute("data-hover", "true");
		fireEvent.pointerLeave(board);
		expect(board).toHaveAttribute("data-hover", "false");
	});

	it("desenha a tinta sobre os botões, sem mexer na acessibilidade", () => {
		const frame = createFrame(2, 2);
		frame[0][0] = true;
		const { container } = render(
			<PixelGrid frame={frame} dispatch={vi.fn()} />,
		);
		expect(
			container.querySelectorAll('[data-ink-slot][data-on="true"]'),
		).toHaveLength(1);
		expect(screen.getAllByRole("button")).toHaveLength(4);
	});

	it("mostra o anel de foco por cima da tinta quando a navegação é por teclado", () => {
		const { container } = render(
			<PixelGrid frame={createFrame(2, 2)} dispatch={vi.fn()} />,
		);
		expect(container.querySelector("[data-focus-ring]")).toBeNull();
		fireEvent.keyDown(
			screen.getByRole("button", { name: "Pixel linha 1, coluna 1" }),
			{ key: "ArrowRight" },
		);
		const ring = container.querySelector("[data-focus-ring]");
		expect(ring).toHaveAttribute("data-row", "0");
		expect(ring).toHaveAttribute("data-col", "1");
		fireEvent.pointerDown(
			screen.getByRole("button", { name: "Pixel linha 2, coluna 2" }),
		);
		expect(container.querySelector("[data-focus-ring]")).toBeNull();
	});
});
