import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { SESSION_KEY } from "./features/auth/session";
import { apiFetch } from "./services/api";
import { installFakeApi } from "./test/fakeApi";

beforeEach(() => {
	localStorage.clear();
	sessionStorage.clear();
	installFakeApi();
});
afterEach(() => vi.unstubAllGlobals());

async function entrar(manter: boolean) {
	await digitar("Email ou usuário", "ana");
	await digitar("Senha", "segredo123");
	if (manter) await userEvent.click(screen.getByLabelText("Manter conectado"));
	await clicar("Entrar");
	return screen.findByRole("tablist", {}, { timeout: 5000 });
}

const digitar = async (rotulo: string, valor: string) =>
	userEvent.type(await screen.findByLabelText(rotulo), valor);
const clicar = (nome: string) =>
	userEvent.click(screen.getByRole("button", { name: nome }));

describe("App", () => {
	it("inicia na tela de login", () => {
		render(<App />);
		expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
		expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
	});

	it("não entra com campos vazios e mostra os erros", async () => {
		render(<App />);
		await clicar("Entrar");
		expect(
			screen.getByText("Informe seu email ou usuário."),
		).toBeInTheDocument();
		expect(screen.getByText("Informe a senha.")).toBeInTheDocument();
		expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
	});

	it("com credenciais válidas, entra no display", async () => {
		render(<App />);
		await digitar("Email ou usuário", "ana");
		await digitar("Senha", "segredo123");
		await clicar("Entrar");
		expect(
			await screen.findByRole("tablist", {}, { timeout: 5000 }),
		).toBeInTheDocument();
		expect(screen.queryByLabelText("Senha")).not.toBeInTheDocument();
	});

	it("credenciais erradas abrem o modal de erro e ficam no login", async () => {
		render(<App />);
		await digitar("Email ou usuário", "ana");
		await digitar("Senha", "errada123");
		await clicar("Entrar");
		const modal = await screen.findByRole("alertdialog");
		expect(modal).toHaveTextContent("Usuário ou senha incorretos.");
		await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
		await vi.waitFor(() =>
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
		);
		expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
	});

	it("o cadastro valida, cria a conta e volta ao login com o usuário preenchido", async () => {
		render(<App />);
		await clicar("Cadastre-se");
		await digitar("Email", "beto@exemplo");
		await digitar("Usuário", "beto");
		await digitar("Senha", "segredo123");
		await digitar("Confirmar senha", "outra");
		await clicar("Cadastrar");
		expect(screen.getByText("Informe um email válido.")).toBeInTheDocument();
		expect(screen.getByText("As senhas não coincidem.")).toBeInTheDocument();

		await userEvent.type(screen.getByLabelText("Email"), ".com");
		await userEvent.clear(screen.getByLabelText("Confirmar senha"));
		await digitar("Confirmar senha", "segredo123");
		await clicar("Cadastrar");
		expect(await screen.findByLabelText("Email ou usuário")).toHaveValue(
			"beto",
		);
		expect(
			screen.getByText("Conta criada. Entre para continuar."),
		).toBeInTheDocument();
	});

	it("usuário já cadastrado abre o modal de erro", async () => {
		render(<App />);
		await clicar("Cadastre-se");
		await digitar("Email", "novo@exemplo.com");
		await digitar("Usuário", "ana");
		await digitar("Senha", "segredo123");
		await digitar("Confirmar senha", "segredo123");
		await clicar("Cadastrar");
		expect(await screen.findByRole("alertdialog")).toHaveTextContent(
			"Este nome de usuário já está em uso.",
		);
	});

	it("sem marcar Manter conectado, a sessão fica em sessionStorage", async () => {
		const primeira = render(<App />);
		await entrar(false);
		expect(sessionStorage.getItem(SESSION_KEY)).not.toBeNull();
		expect(localStorage.getItem(SESSION_KEY)).toBeNull();
		primeira.unmount();
		sessionStorage.clear(); // fechar a aba
		render(<App />);
		expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
	});

	it("com Manter conectado, recarregar abre direto no display", async () => {
		const primeira = render(<App />);
		await entrar(true);
		primeira.unmount();
		render(<App />);
		expect(screen.getByRole("tablist")).toBeInTheDocument();
	});

	it("Sair apaga a sessão e volta ao login", async () => {
		const primeira = render(<App />);
		await entrar(true);
		await userEvent.click(screen.getByRole("tab", { name: "Configurações" }));
		await clicar("Sair");
		expect(await screen.findByLabelText("Senha")).toBeInTheDocument();
		primeira.unmount();
		render(<App />);
		expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
	});

	it("um 401 numa chamada autenticada volta ao login com aviso de sessão expirada", async () => {
		render(<App />);
		await entrar(true);
		vi.stubGlobal(
			"fetch",
			vi.fn(
				async () =>
					new Response(
						JSON.stringify({ error: { code: "unauthorized", message: "x" } }),
						{ status: 401 },
					),
			),
		);
		await act(async () => {
			await apiFetch("/display", { auth: true }).catch(() => {});
		});
		expect(await screen.findByLabelText("Senha")).toBeInTheDocument();
		expect(
			screen.getByText("Sessão expirada. Entre novamente."),
		).toBeInTheDocument();
		expect(localStorage.getItem(SESSION_KEY)).toBeNull();
	});
});
