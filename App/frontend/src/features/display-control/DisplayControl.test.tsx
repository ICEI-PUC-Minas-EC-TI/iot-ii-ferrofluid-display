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

	it("durante o envio o botão mostra Enviando… e fica desabilitado", () => {
		setup("sending");
		expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
	});

	it("mostra Enviado após sucesso", () => {
		setup("success");
		expect(screen.getByText("Enviado")).toBeInTheDocument();
	});

	it("mostra Falha ao enviar após erro", () => {
		setup("error");
		expect(screen.getByText("Falha ao enviar")).toBeInTheDocument();
	});
});
