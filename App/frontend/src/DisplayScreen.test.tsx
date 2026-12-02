import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DisplayScreen } from "./DisplayScreen";
import { installFakeApi } from "./test/fakeApi";

const pixels = () => screen.getAllByRole("button", { name: /^Pixel linha/ });
const abrir = (nome: string) =>
	userEvent.click(screen.getByRole("tab", { name: nome }));
async function definir(rotulo: string, valor: string) {
	const campo = screen.getByLabelText(rotulo);
	await userEvent.clear(campo);
	await userEvent.type(campo, valor);
}

async function sobrescrever() {
	await abrir("Configurações");
	await userEvent.click(
		screen.getByLabelText("Sobrescrever tamanho do display"),
	);
	await userEvent.click(screen.getByRole("button", { name: "Sobrescrever" }));
}

beforeEach(() => {
	localStorage.clear();
	installFakeApi();
});
afterEach(() => vi.unstubAllGlobals());

describe("DisplayScreen", () => {
	it("inicia na aba Frame com 144 pixels (9×16)", () => {
		render(<DisplayScreen onLogout={() => {}} />);
		expect(pixels()).toHaveLength(144);
	});

	it("mudar Colunas para 10 resulta em 90 pixels", async () => {
		render(<DisplayScreen onLogout={() => {}} />);
		await sobrescrever();
		await definir("Colunas", "10");
		await abrir("Frame");
		expect(pixels()).toHaveLength(90);
	});

	it("o quadro sobrevive à troca de aba", async () => {
		render(<DisplayScreen onLogout={() => {}} />);
		fireEvent.pointerDown(pixels()[0]);
		fireEvent.pointerUp(window);
		await abrir("Configurações");
		await abrir("Frame");
		expect(pixels()[0]).toHaveAttribute("aria-pressed", "true");
	});

	it("redimensionar preserva a área comum", async () => {
		render(<DisplayScreen onLogout={() => {}} />);
		fireEvent.pointerDown(pixels()[0]);
		fireEvent.pointerUp(window);
		await sobrescrever();
		await definir("Linhas", "20");
		await abrir("Frame");
		expect(pixels()[0]).toHaveAttribute("aria-pressed", "true");
		expect(pixels()).toHaveLength(20 * 16);
	});

	it("digitar uma dimensão não corta o desenho no meio da digitação", async () => {
		render(<DisplayScreen onLogout={() => {}} />);
		fireEvent.pointerDown(pixels()[10]);
		fireEvent.pointerUp(window);
		await sobrescrever();
		await definir("Colunas", "20");
		await abrir("Frame");
		expect(pixels()).toHaveLength(9 * 20);
		expect(pixels()[10]).toHaveAttribute("aria-pressed", "true");
	});

	it("restaura as dimensões salvas ao recarregar", async () => {
		const primeira = render(<DisplayScreen onLogout={() => {}} />);
		await sobrescrever();
		await definir("Colunas", "10");
		await userEvent.keyboard("{Enter}");
		primeira.unmount();
		render(<DisplayScreen onLogout={() => {}} />);
		expect(pixels()).toHaveLength(90);
	});

	it("busca o tamanho no backend e monta a grade com ele", async () => {
		installFakeApi({ display: { rows: 4, columns: 6 } });
		render(<DisplayScreen onLogout={() => {}} />);
		await vi.waitFor(() => expect(pixels()).toHaveLength(24));
	});

	it("desmarcar a sobrescrita refaz o GET e volta ao tamanho do backend", async () => {
		render(<DisplayScreen onLogout={() => {}} />);
		await sobrescrever();
		await definir("Colunas", "10");
		await userEvent.keyboard("{Enter}");
		await userEvent.click(
			screen.getByLabelText("Sobrescrever tamanho do display"),
		);
		await vi.waitFor(() =>
			expect(screen.getByLabelText("Colunas")).toHaveValue(16),
		);
		await abrir("Frame");
		expect(pixels()).toHaveLength(144);
	});

	it("com sobrescrita ligada, o tamanho do backend não é aplicado ao entrar", async () => {
		localStorage.setItem(
			"ferrofluid.settings",
			'{"rows":3,"cols":3,"override":true}',
		);
		render(<DisplayScreen onLogout={() => {}} />);
		await new Promise((r) => setTimeout(r, 50));
		expect(pixels()).toHaveLength(9);
	});

	it("falha ao buscar o tamanho abre o modal de erro e mantém a grade", async () => {
		vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
		render(<DisplayScreen onLogout={() => {}} />);
		expect(await screen.findByRole("alertdialog")).toHaveTextContent(
			"Não foi possível falar com o servidor.",
		);
		expect(pixels()).toHaveLength(144);
	});

	it("enviar um quadro de tamanho sobrescrito mostra o 422 no modal", async () => {
		render(<DisplayScreen onLogout={() => {}} />);
		await sobrescrever();
		await definir("Colunas", "10");
		await userEvent.keyboard("{Enter}");
		await abrir("Frame");
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
		expect(await screen.findByRole("alertdialog")).toHaveTextContent(
			"O tamanho do quadro é diferente do tamanho do display físico.",
		);
	});

	it("enviar mostra Enviando… e a troca de aba não perde o status", async () => {
		const { fetchMock } = installFakeApi();
		const resposta = fetchMock.getMockImplementation();
		let liberar: () => void = () => {};
		fetchMock.mockImplementation(async (url, init) => {
			if (url.endsWith("/frames")) {
				await new Promise<void>((resolve) => {
					liberar = resolve;
				});
			}
			return resposta?.(url, init) as Promise<Response>;
		});
		render(<DisplayScreen onLogout={() => {}} />);
		fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
		expect(
			await screen.findByRole("button", { name: "Enviando…" }),
		).toHaveAttribute("aria-disabled", "true");
		await abrir("Configurações");
		await abrir("Frame");
		expect(screen.getByRole("button", { name: "Enviando…" })).toHaveAttribute(
			"aria-disabled",
			"true",
		);
		liberar();
		expect(
			await screen.findByRole("button", { name: "Enviado" }),
		).toBeInTheDocument();
	});
	it("tem as abas Frame, Animação e Configurações, nessa ordem", () => {
		render(<DisplayScreen onLogout={() => {}} />);
		expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
			"Frame",
			"Animação",
			"Configurações",
		]);
	});

	it("abrir Animação mostra o painel da animação", async () => {
		render(<DisplayScreen onLogout={() => {}} />);
		await abrir("Animação");
		expect(
			screen.getByRole("button", { name: "Adicionar quadro" }),
		).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Prévia" })).toBeInTheDocument();
	});

	it("o quadro da aba Frame e a animação sobrevivem à troca de aba", async () => {
		render(<DisplayScreen onLogout={() => {}} />);
		fireEvent.pointerDown(pixels()[0]);
		fireEvent.pointerUp(window);
		await abrir("Animação");
		expect(pixels()[0]).toHaveAttribute("aria-pressed", "false");
		fireEvent.pointerDown(pixels()[1]);
		fireEvent.pointerUp(window);
		await userEvent.click(
			screen.getByRole("button", { name: "Adicionar quadro" }),
		);
		await abrir("Frame");
		expect(pixels()[0]).toHaveAttribute("aria-pressed", "true");
		expect(pixels()[1]).toHaveAttribute("aria-pressed", "false");
		await abrir("Animação");
		expect(
			screen.getByRole("button", { name: "Quadro 2" }),
		).toBeInTheDocument();
		expect(pixels()[1]).toHaveAttribute("aria-pressed", "true");
	});

	it("enviar a animação faz POST /animations e não toca o histórico", async () => {
		const { fetchMock, animations } = installFakeApi();
		render(<DisplayScreen onLogout={() => {}} />);
		await abrir("Animação");
		fireEvent.pointerDown(pixels()[0]);
		fireEvent.pointerUp(window);
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
		expect(
			await screen.findByRole("button", { name: "Enviado" }),
		).toBeInTheDocument();
		expect(animations).toHaveLength(1);
		const [a] = animations as {
			rows: number;
			columns: number;
			frame_ms: number;
			repeat: number | null;
			frames: number[][];
		}[];
		expect(a).toMatchObject({ rows: 9, columns: 16, frame_ms: 500, repeat: 1 });
		expect(a.frames).toHaveLength(1);
		expect(a.frames[0]).toHaveLength(144);
		expect(a.frames[0][0]).toBe(1);
		const urls = fetchMock.mock.calls.map(([u]) => String(u));
		expect(urls.some((u) => u.includes("/frames"))).toBe(false);
	});

	it("repetir até o limite envia repeat null", async () => {
		const { animations } = installFakeApi();
		render(<DisplayScreen onLogout={() => {}} />);
		await abrir("Animação");
		await userEvent.click(screen.getByLabelText("Repetir"));
		await userEvent.click(screen.getByLabelText("Até o limite de 30 s"));
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
		await screen.findByRole("button", { name: "Enviado" });
		expect(animations[0]).toMatchObject({ repeat: null });
	});

	it("mudar o tamanho em Configurações redimensiona os quadros da animação", async () => {
		render(<DisplayScreen onLogout={() => {}} />);
		await abrir("Animação");
		await userEvent.click(
			screen.getByRole("button", { name: "Adicionar quadro" }),
		);
		await sobrescrever();
		await definir("Colunas", "10");
		await abrir("Animação");
		expect(pixels()).toHaveLength(90);
		expect(
			screen.getByRole("button", { name: "Quadro 2" }),
		).toBeInTheDocument();
	});

	it("falha no envio da animação abre o modal de erro", async () => {
		render(<DisplayScreen onLogout={() => {}} />);
		await sobrescrever();
		await definir("Colunas", "10");
		await userEvent.keyboard("{Enter}");
		await abrir("Animação");
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
		expect(await screen.findByRole("alertdialog")).toHaveTextContent(
			"O tamanho do quadro é diferente do tamanho do display físico.",
		);
	});
});
