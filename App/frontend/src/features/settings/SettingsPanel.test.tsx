import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsPanel } from "./SettingsPanel";

function setup() {
	const onChange = vi.fn();
	const onLogout = vi.fn();
	render(
		<SettingsPanel
			settings={{ rows: 9, cols: 16 }}
			onChange={onChange}
			onLogout={onLogout}
		/>,
	);
	return {
		onChange,
		onLogout,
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
		expect(onChange).toHaveBeenCalledWith({ rows: 9, cols: 20 });
	});

	it("Enter aplica o valor", async () => {
		const { onChange, colunas } = setup();
		await userEvent.clear(colunas);
		await userEvent.type(colunas, "12{Enter}");
		expect(onChange).toHaveBeenCalledWith({ rows: 9, cols: 12 });
	});

	it("valor acima do limite é limitado a 32 e o campo passa a mostrar 32", async () => {
		const { onChange, linhas } = setup();
		await userEvent.clear(linhas);
		await userEvent.type(linhas, "99");
		await userEvent.tab();
		expect(onChange).toHaveBeenCalledWith({ rows: 32, cols: 16 });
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
});
