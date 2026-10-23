import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsPanel } from "./SettingsPanel";

function setup(override = true) {
	const onChange = vi.fn();
	const onLogout = vi.fn();
	const onOverrideChange = vi.fn().mockResolvedValue(undefined);
	render(
		<SettingsPanel
			settings={{ rows: 9, cols: 16, override }}
			onChange={onChange}
			onOverrideChange={onOverrideChange}
			onLogout={onLogout}
		/>,
	);
	return {
		onChange,
		onLogout,
		onOverrideChange,
		sobrescrever: screen.getByLabelText("Sobrescrever tamanho do display"),
		colunas: screen.getByLabelText("Colunas") as HTMLInputElement,
		linhas: screen.getByLabelText("Linhas") as HTMLInputElement,
	};
}

describe("SettingsPanel", () => {
	it("mostra os valores atuais", () => {
		const { colunas, linhas } = setup();
		expect(colunas).toHaveValue(16);
		expect(linhas).toHaveValue(9);
	});

	it("digitar não aplica; o valor só é aplicado ao sair do campo", async () => {
		const { onChange, colunas } = setup();
		await userEvent.clear(colunas);
		await userEvent.type(colunas, "20");
		expect(onChange).not.toHaveBeenCalled();
		await userEvent.tab();
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange).toHaveBeenCalledWith({
			rows: 9,
			cols: 20,
			override: true,
		});
	});

	it("Enter aplica o valor", async () => {
		const { onChange, colunas } = setup();
		await userEvent.clear(colunas);
		await userEvent.type(colunas, "12{Enter}");
		expect(onChange).toHaveBeenCalledWith({
			rows: 9,
			cols: 12,
			override: true,
		});
	});

	it("valor acima do limite é limitado a 32 e o campo passa a mostrar 32", async () => {
		const { onChange, linhas } = setup();
		await userEvent.clear(linhas);
		await userEvent.type(linhas, "99");
		await userEvent.tab();
		expect(onChange).toHaveBeenCalledWith({
			rows: 32,
			cols: 16,
			override: true,
		});
		expect(linhas).toHaveValue(32);
	});

	it("campo vazio não chama onChange e volta ao valor atual no blur", async () => {
		const { onChange, colunas } = setup();
		await userEvent.clear(colunas);
		expect(onChange).not.toHaveBeenCalled();
		fireEvent.blur(colunas);
		expect(colunas).toHaveValue(16);
	});

	it("Sair chama onLogout", async () => {
		const { onLogout } = setup();
		await userEvent.click(screen.getByRole("button", { name: "Sair" }));
		expect(onLogout).toHaveBeenCalledTimes(1);
	});

	it("explica que os limites são de desenvolvimento", () => {
		setup();
		expect(screen.getByText(/não do hardware/)).toBeInTheDocument();
	});

	describe("sobrescrita de tamanho", () => {
		it("sem sobrescrita, os campos ficam desabilitados e a caixa desmarcada", () => {
			const { colunas, linhas, sobrescrever } = setup(false);
			expect(colunas).toBeDisabled();
			expect(linhas).toBeDisabled();
			expect(sobrescrever).not.toBeChecked();
		});

		it("marcar pede confirmação e só liga depois de confirmar", async () => {
			const { onOverrideChange, sobrescrever } = setup(false);
			await userEvent.click(sobrescrever);
			expect(screen.getByRole("alertdialog")).toHaveTextContent(
				/incompatibilidade com o seu display físico/,
			);
			expect(onOverrideChange).not.toHaveBeenCalled();
			await userEvent.click(
				screen.getByRole("button", { name: "Sobrescrever" }),
			);
			expect(onOverrideChange).toHaveBeenCalledWith(true);
		});

		it("cancelar a confirmação não liga a sobrescrita", async () => {
			const { onOverrideChange, sobrescrever } = setup(false);
			await userEvent.click(sobrescrever);
			await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
			expect(onOverrideChange).not.toHaveBeenCalled();
			await vi.waitFor(() =>
				expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
			);
		});

		it("desmarcar desliga direto, sem confirmação", async () => {
			const { onOverrideChange, sobrescrever, colunas } = setup(true);
			expect(colunas).toBeEnabled();
			await userEvent.click(sobrescrever);
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
			expect(onOverrideChange).toHaveBeenCalledWith(false);
		});
	});
});
