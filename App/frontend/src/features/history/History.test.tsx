import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DisplayScreen } from "../../DisplayScreen";
import { installFakeApi } from "../../test/fakeApi";

const pixels = () => screen.getAllByRole("button", { name: /^Pixel linha/ });
const abrirHistorico = () =>
	userEvent.click(screen.getByRole("button", { name: "Histórico" }));
const overlay = () =>
	screen.queryByRole("dialog", { name: "Histórico de quadros" });
const card = (index: number) =>
	document.querySelector<HTMLElement>(`[data-cc-index="${index}"]`);
const fechou = () =>
	vi.waitFor(() => expect(overlay()).not.toBeInTheDocument(), {
		timeout: 3000,
	});

function acender(index: number) {
	fireEvent.pointerDown(pixels()[index]);
	fireEvent.pointerUp(window);
}

// O carrossel anima por requestAnimationFrame; sob carga a suíte inteira passa dos 5 s padrão.
vi.setConfig({ testTimeout: 15000 });

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("Histórico", () => {
	it("sem quadros enviados, mostra a mensagem de vazio", async () => {
		installFakeApi();
		render(<DisplayScreen onLogout={() => {}} />);
		await abrirHistorico();
		expect(
			await screen.findByText("Nenhum quadro enviado ainda"),
		).toBeVisible();
	});

	it("clicar num card carrega o quadro no editor, sem enviar, e fecha", async () => {
		const api = installFakeApi();
		render(<DisplayScreen onLogout={() => {}} />);
		acender(0);
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
		await vi.waitFor(() => expect(api.frames).toHaveLength(1));
		await userEvent.click(
			screen.getByRole("button", { name: "Limpar quadro" }),
		);
		expect(pixels()[0]).toHaveAttribute("aria-pressed", "false");

		await abrirHistorico();
		await vi.waitFor(() => expect(card(0)).toBeInTheDocument());
		await userEvent.click(card(0) as HTMLElement);

		expect(pixels()[0]).toHaveAttribute("aria-pressed", "true");
		expect(api.frames).toHaveLength(1);
		await fechou();
	});

	it("Esc fecha sem alterar o quadro", async () => {
		const api = installFakeApi();
		render(<DisplayScreen onLogout={() => {}} />);
		acender(0);
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
		await vi.waitFor(() => expect(api.frames).toHaveLength(1));
		await userEvent.click(
			screen.getByRole("button", { name: "Limpar quadro" }),
		);

		await abrirHistorico();
		await vi.waitFor(() => expect(card(0)).toBeInTheDocument());
		await userEvent.keyboard("{Escape}");

		await fechou();
		expect(pixels()[0]).toHaveAttribute("aria-pressed", "false");
	});

	it("quadro de outro tamanho pede confirmação; cancelar não carrega nada", async () => {
		const api = installFakeApi();
		api.history.push({
			id: 99,
			rows: 2,
			columns: 3,
			data: [1, 0, 0, 0, 0, 1],
			createdAt: new Date().toISOString(),
		});
		render(<DisplayScreen onLogout={() => {}} />);
		await abrirHistorico();
		await vi.waitFor(() => expect(card(0)).toBeInTheDocument());
		await userEvent.click(card(0) as HTMLElement);

		const aviso = await screen.findByRole("alertdialog");
		expect(aviso).toHaveTextContent("2×3");
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(pixels()).toHaveLength(144);
		expect(overlay()).toBeInTheDocument();
	});

	it("confirmar o aviso redimensiona o editor e carrega o quadro", async () => {
		const api = installFakeApi();
		api.history.push({
			id: 99,
			rows: 2,
			columns: 3,
			data: [1, 0, 0, 0, 0, 1],
			createdAt: new Date().toISOString(),
		});
		render(<DisplayScreen onLogout={() => {}} />);
		await abrirHistorico();
		await vi.waitFor(() => expect(card(0)).toBeInTheDocument());
		await userEvent.click(card(0) as HTMLElement);
		await userEvent.click(
			await screen.findByRole("button", { name: "Carregar" }),
		);

		expect(pixels()).toHaveLength(6);
		expect(pixels()[0]).toHaveAttribute("aria-pressed", "true");
		expect(pixels()[5]).toHaveAttribute("aria-pressed", "true");
		expect(
			JSON.parse(localStorage.getItem("ferrofluid.settings") ?? "{}"),
		).toEqual({ rows: 2, cols: 3, override: true });
		await fechou();
	});

	it("falha ao buscar o histórico fecha o overlay e abre o modal de erro", async () => {
		const { fetchMock } = installFakeApi();
		const resposta = fetchMock.getMockImplementation();
		fetchMock.mockImplementation(async (url, init) => {
			if (String(url).endsWith("/frames/history"))
				throw new TypeError("offline");
			return resposta?.(url, init) as Promise<Response>;
		});
		render(<DisplayScreen onLogout={() => {}} />);
		await abrirHistorico();
		expect(await screen.findByRole("alertdialog")).toHaveTextContent(
			"Não foi possível falar com o servidor.",
		);
		await fechou();
	});
});
