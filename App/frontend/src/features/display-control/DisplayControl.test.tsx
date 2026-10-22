import { fireEvent, render, screen } from "@testing-library/react";
import { DisplayControl } from "./DisplayControl";
import { createFrame } from "./frame";
import type { SendStatus } from "./useSendFrame";

function setup(status: SendStatus = "idle") {
	const dispatch = vi.fn();
	const onSend = vi.fn();
	render(
		<DisplayControl
			frame={createFrame(2, 2)}
			dispatch={dispatch}
			status={status}
			onSend={onSend}
		/>,
	);
	return { dispatch, onSend };
}

describe("DisplayControl", () => {
	it("Limpar quadro despacha clear", () => {
		const { dispatch } = setup();
		fireEvent.click(screen.getByRole("button", { name: "Limpar quadro" }));
		expect(dispatch).toHaveBeenCalledWith({ type: "clear" });
	});

	it("Enviar chama onSend uma vez", () => {
		const { onSend } = setup();
		fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
		expect(onSend).toHaveBeenCalledTimes(1);
	});

	it("durante o envio o botão mostra Enviando…, fica aria-disabled (mantém o foco) e ignora cliques", () => {
		const { onSend } = setup("sending");
		const botao = screen.getByRole("button", { name: "Enviando…" });
		expect(botao).toHaveAttribute("aria-disabled", "true");
		expect(botao).not.toBeDisabled();
		fireEvent.click(botao);
		expect(onSend).not.toHaveBeenCalled();
	});

	it("anuncia o status do envio numa região aria-live", () => {
		setup("success");
		const regiao = screen.getByRole("status");
		expect(regiao).toHaveAttribute("aria-live", "polite");
		expect(regiao).toHaveTextContent("Enviado");
	});

	it("anuncia Falha ao enviar após erro", () => {
		setup("error");
		expect(screen.getByRole("status")).toHaveTextContent("Falha ao enviar");
	});

	it("a região de status fica vazia sem envio", () => {
		setup("idle");
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
	});
});
