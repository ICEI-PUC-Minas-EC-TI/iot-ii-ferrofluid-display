import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsPanel } from "./SettingsPanel";

function setup() {
	const onChange = vi.fn();
	render(
		<SettingsPanel settings={{ rows: 9, cols: 16 }} onChange={onChange} />,
	);
	return {
		onChange,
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

	it("digitar um valor válido chama onChange", async () => {
		const { onChange, colunas } = setup();
		await userEvent.clear(colunas);
		await userEvent.type(colunas, "20");
		expect(onChange).toHaveBeenLastCalledWith({ rows: 9, cols: 20 });
	});

	it("valor acima do limite é limitado a 32", async () => {
		const { onChange, linhas } = setup();
		await userEvent.clear(linhas);
		await userEvent.type(linhas, "99");
		expect(onChange).toHaveBeenLastCalledWith({ rows: 32, cols: 16 });
	});

	it("campo vazio não chama onChange e volta ao valor atual no blur", async () => {
		const { onChange, colunas } = setup();
		await userEvent.clear(colunas);
		expect(onChange).not.toHaveBeenCalled();
		fireEvent.blur(colunas);
		expect(colunas).toHaveValue(16);
	});

	it("explica que os limites são de desenvolvimento", () => {
		setup();
		expect(screen.getByText(/não do hardware/)).toBeInTheDocument();
	});
});
