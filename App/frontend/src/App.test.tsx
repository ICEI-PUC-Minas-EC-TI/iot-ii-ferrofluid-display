import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

beforeEach(() => localStorage.clear());

async function entrar(manter: boolean) {
	await digitar("Email ou usuário", "ana");
	await digitar("Senha", "segredo");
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

	it("com os dois campos preenchidos, entra no display", async () => {
		render(<App />);
		await digitar("Email ou usuário", "ana");
		await digitar("Senha", "segredo");
		await clicar("Entrar");
		expect(
			await screen.findByRole("button", { name: "Entrando…" }),
		).toBeInTheDocument();
		expect(
			await screen.findByRole("tablist", {}, { timeout: 5000 }),
		).toBeInTheDocument();
		expect(screen.queryByLabelText("Senha")).not.toBeInTheDocument();
	});

	it("o cadastro troca o conteúdo, valida e volta ao login com o usuário preenchido", async () => {
		render(<App />);
		await clicar("Cadastre-se");
		await digitar("Email", "ana@exemplo");
		await digitar("Usuário", "ana");
		await digitar("Senha", "segredo");
		await digitar("Confirmar senha", "outra");
		await clicar("Cadastrar");
		expect(screen.getByText("Informe um email válido.")).toBeInTheDocument();
		expect(screen.getByText("As senhas não coincidem.")).toBeInTheDocument();

		await userEvent.type(screen.getByLabelText("Email"), ".com");
		await userEvent.clear(screen.getByLabelText("Confirmar senha"));
		await digitar("Confirmar senha", "segredo");
		await clicar("Cadastrar");
		expect(await screen.findByLabelText("Email ou usuário")).toHaveValue("ana");
		expect(
			screen.getByText("Conta criada. Entre para continuar."),
		).toBeInTheDocument();
	});

	it("sem marcar Manter conectado, recarregar volta ao login", async () => {
		const primeira = render(<App />);
		await entrar(false);
		primeira.unmount();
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
});
