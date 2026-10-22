import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

const pixels = () => screen.getAllByRole("button", { name: /^Pixel linha/ });
const abrir = (nome: string) =>
	userEvent.click(screen.getByRole("tab", { name: nome }));
async function definir(rotulo: string, valor: string) {
	const campo = screen.getByLabelText(rotulo);
	await userEvent.clear(campo);
	await userEvent.type(campo, valor);
}

beforeEach(() => localStorage.clear());

describe("App", () => {
	it("inicia na aba Controle com 144 pixels (9×16)", () => {
		render(<App />);
		expect(pixels()).toHaveLength(144);
	});

	it("mudar Colunas para 10 resulta em 90 pixels", async () => {
		render(<App />);
		await abrir("Configurações");
		await definir("Colunas", "10");
		await abrir("Controle");
		expect(pixels()).toHaveLength(90);
	});

	it("o quadro sobrevive à troca de aba", async () => {
		render(<App />);
		fireEvent.pointerDown(pixels()[0]);
		fireEvent.pointerUp(window);
		await abrir("Configurações");
		await abrir("Controle");
		expect(pixels()[0]).toHaveAttribute("aria-pressed", "true");
	});

	it("redimensionar preserva a área comum", async () => {
		render(<App />);
		fireEvent.pointerDown(pixels()[0]);
		fireEvent.pointerUp(window);
		await abrir("Configurações");
		await definir("Linhas", "20");
		await abrir("Controle");
		expect(pixels()[0]).toHaveAttribute("aria-pressed", "true");
		expect(pixels()).toHaveLength(20 * 16);
	});

	it("digitar uma dimensão não corta o desenho no meio da digitação", async () => {
		render(<App />);
		fireEvent.pointerDown(pixels()[10]);
		fireEvent.pointerUp(window);
		await abrir("Configurações");
		await definir("Colunas", "20");
		await abrir("Controle");
		expect(pixels()).toHaveLength(9 * 20);
		expect(pixels()[10]).toHaveAttribute("aria-pressed", "true");
	});

	it("restaura as dimensões salvas ao recarregar", async () => {
		const primeira = render(<App />);
		await abrir("Configurações");
		await definir("Colunas", "10");
		await userEvent.keyboard("{Enter}");
		primeira.unmount();
		render(<App />);
		expect(pixels()).toHaveLength(90);
	});

	it("enviar mostra Enviando… e a troca de aba não perde o status", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		render(<App />);
		fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
		expect(
			await screen.findByRole("button", { name: "Enviando…" }),
		).toHaveAttribute("aria-disabled", "true");
		await abrir("Configurações");
		await abrir("Controle");
		expect(screen.getByRole("button", { name: "Enviando…" })).toHaveAttribute(
			"aria-disabled",
			"true",
		);
		vi.useRealTimers();
	});
});
