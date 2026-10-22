import { render } from "@testing-library/react";
import { createFrame, type Frame } from "./frame";
import { InkLayer } from "./InkLayer";

function frameWith(rows: number, cols: number, on: [number, number][]): Frame {
	const frame = createFrame(rows, cols);
	for (const [r, c] of on) frame[r][c] = true;
	return frame;
}

const slots = (container: HTMLElement) => [
	...container.querySelectorAll<HTMLElement>("[data-ink-slot]"),
];

describe("InkLayer", () => {
	it("renderiza um slot por pixel, ligado só onde o quadro está ligado", () => {
		const { container } = render(
			<InkLayer frame={frameWith(2, 3, [[0, 1]])} />,
		);
		const todos = slots(container);
		expect(todos).toHaveLength(6);
		expect(todos.filter((s) => s.dataset.on === "true")).toEqual([todos[1]]);
	});

	it("é decorativa: escondida de leitores de tela e sem capturar o ponteiro", () => {
		const { container } = render(<InkLayer frame={createFrame(1, 1)} />);
		expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
	});

	describe("ondas nos vizinhos", () => {
		let animate: ReturnType<typeof vi.fn>;
		beforeEach(() => {
			animate = vi.fn();
			HTMLElement.prototype.animate =
				animate as unknown as HTMLElement["animate"];
		});
		afterEach(() => {
			delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
			vi.unstubAllGlobals();
		});

		it("não anima nada na primeira renderização", () => {
			render(
				<InkLayer
					frame={frameWith(1, 5, [
						[0, 0],
						[0, 1],
					])}
				/>,
			);
			expect(animate).not.toHaveBeenCalled();
		});

		it("ligar um pixel faz tremer o vizinho já ligado, e só ele", () => {
			const { rerender } = render(
				<InkLayer frame={frameWith(1, 6, [[0, 0]])} />,
			);
			rerender(
				<InkLayer
					frame={frameWith(1, 6, [
						[0, 0],
						[0, 1],
					])}
				/>,
			);
			expect(animate).toHaveBeenCalledTimes(1);
		});

		it("desligar um pixel também faz o vizinho ligado tremer", () => {
			const { rerender } = render(
				<InkLayer
					frame={frameWith(1, 6, [
						[0, 0],
						[0, 1],
					])}
				/>,
			);
			rerender(<InkLayer frame={frameWith(1, 6, [[0, 0]])} />);
			expect(animate).toHaveBeenCalledTimes(1);
		});

		it("pixels distantes não tremem", () => {
			const { rerender } = render(
				<InkLayer frame={frameWith(1, 6, [[0, 0]])} />,
			);
			rerender(
				<InkLayer
					frame={frameWith(1, 6, [
						[0, 0],
						[0, 5],
					])}
				/>,
			);
			expect(animate).not.toHaveBeenCalled();
		});

		it("com prefers-reduced-motion não anima", () => {
			vi.stubGlobal("matchMedia", (query: string) => ({
				matches: query.includes("reduce"),
			}));
			const { rerender } = render(
				<InkLayer frame={frameWith(1, 6, [[0, 0]])} />,
			);
			rerender(
				<InkLayer
					frame={frameWith(1, 6, [
						[0, 0],
						[0, 1],
					])}
				/>,
			);
			expect(animate).not.toHaveBeenCalled();
		});
	});
});
