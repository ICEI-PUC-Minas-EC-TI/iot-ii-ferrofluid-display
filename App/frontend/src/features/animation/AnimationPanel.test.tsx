import { act, fireEvent, render, screen } from "@testing-library/react";
import type { SendStatus } from "../display-control/useSendFrame";
import { AnimationPanel } from "./AnimationPanel";
import { type AnimationState, createAnimation } from "./animationReducer";

function estado(extra: Partial<AnimationState> = {}): AnimationState {
	return { ...createAnimation(2, 2), ...extra };
}

function setup(state: AnimationState = estado(), status: SendStatus = "idle") {
	const dispatch = vi.fn();
	const onSend = vi.fn();
	const view = render(
		<AnimationPanel
			state={state}
			dispatch={dispatch}
			status={status}
			onSend={onSend}
		/>,
	);
	return { dispatch, onSend, view };
}

const doisQuadros = () => {
	const base = createAnimation(2, 2);
	return estado({
		frames: [base.frames[0], base.frames[0].map((l) => [...l])],
	});
};

describe("AnimationPanel", () => {
	afterEach(() => vi.useRealTimers());

	it("Adicionar quadro despacha add", () => {
		const { dispatch } = setup();
		fireEvent.click(screen.getByRole("button", { name: "Adicionar quadro" }));
		expect(dispatch).toHaveBeenCalledWith({ type: "add" });
	});

	it("a timeline tem uma miniatura por quadro, com aria-current no selecionado", () => {
		setup(doisQuadros());
		expect(screen.getByRole("button", { name: "Quadro 1" })).toHaveAttribute(
			"aria-current",
			"true",
		);
		expect(
			screen.getByRole("button", { name: "Quadro 2" }),
		).not.toHaveAttribute("aria-current");
	});

	it("remover fica aria-disabled com 1 quadro e ignora cliques", () => {
		const { dispatch } = setup();
		const botao = screen.getByRole("button", { name: "Remover quadro" });
		expect(botao).toHaveAttribute("aria-disabled", "true");
		fireEvent.click(botao);
		expect(dispatch).not.toHaveBeenCalled();
	});

	it("remover despacha remove com 2 quadros", () => {
		const { dispatch } = setup(doisQuadros());
		fireEvent.click(screen.getByRole("button", { name: "Remover quadro" }));
		expect(dispatch).toHaveBeenCalledWith({ type: "remove" });
	});

	it("clicar numa miniatura despacha select", () => {
		const { dispatch } = setup(doisQuadros());
		fireEvent.click(screen.getByRole("button", { name: "Quadro 2" }));
		expect(dispatch).toHaveBeenCalledWith({ type: "select", index: 1 });
	});

	it("mostra o total ao vivo", () => {
		setup(doisQuadros());
		expect(screen.getByText("1 s de 30 s")).toBeInTheDocument();
	});

	it("Até o limite mostra 30 s de 30 s e desabilita as repetições", () => {
		setup(estado({ repeat: { loop: true, times: 2, untilLimit: true } }));
		expect(screen.getByText("30 s de 30 s")).toBeInTheDocument();
		expect(screen.getByLabelText("Número de repetições")).toBeDisabled();
	});

	it("a duração é em segundos e despacha setFrameMs em ms inteiros", () => {
		const { dispatch } = setup();
		const campo = screen.getByLabelText("Duração por quadro (s)");
		expect(campo).toHaveValue(0.5);
		fireEvent.change(campo, { target: { value: "1.2" } });
		expect(dispatch).toHaveBeenCalledWith({ type: "setFrameMs", ms: 1200 });
	});

	it("ignora duração inválida", () => {
		const { dispatch } = setup();
		fireEvent.change(screen.getByLabelText("Duração por quadro (s)"), {
			target: { value: "" },
		});
		expect(dispatch).not.toHaveBeenCalled();
	});

	it("Repetir despacha setRepeat", () => {
		const { dispatch } = setup();
		fireEvent.click(screen.getByLabelText("Repetir"));
		expect(dispatch).toHaveBeenCalledWith({
			type: "setRepeat",
			repeat: { loop: true, times: 2, untilLimit: false },
		});
	});

	it("limita as repetições a maxTimes", () => {
		const { dispatch } = setup(
			estado({ repeat: { loop: true, times: 2, untilLimit: false } }),
		);
		fireEvent.change(screen.getByLabelText("Número de repetições"), {
			target: { value: "999" },
		});
		// 30000 / (1 * 500) = 60
		expect(dispatch).toHaveBeenCalledWith({
			type: "setRepeat",
			repeat: { loop: true, times: 60, untilLimit: false },
		});
	});

	it("com problema de tempo, Enviar e Prévia ficam aria-disabled e a mensagem aparece", () => {
		const { onSend } = setup(estado({ frameMs: 100 }));
		const enviar = screen.getByRole("button", { name: "Enviar" });
		const previa = screen.getByRole("button", { name: "Prévia" });
		expect(enviar).toHaveAttribute("aria-disabled", "true");
		expect(previa).toHaveAttribute("aria-disabled", "true");
		expect(screen.getByRole("alert")).toHaveTextContent(/entre 200 ms/);
		fireEvent.click(enviar);
		fireEvent.click(previa);
		expect(onSend).not.toHaveBeenCalled();
		expect(screen.getByRole("button", { name: "Prévia" })).toBeInTheDocument();
	});

	it("Enviar chama onSend", () => {
		const { onSend } = setup();
		fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
		expect(onSend).toHaveBeenCalledTimes(1);
	});

	it("durante o envio mostra Enviando… e ignora cliques", () => {
		const { onSend } = setup(estado(), "sending");
		const botao = screen.getByRole("button", { name: "Enviando…" });
		expect(botao).toHaveAttribute("aria-disabled", "true");
		fireEvent.click(botao);
		expect(onSend).not.toHaveBeenCalled();
		expect(screen.getByRole("status")).toHaveTextContent("Enviando…");
	});

	it("Limpar quadro despacha clear no quadro", () => {
		const { dispatch } = setup();
		fireEvent.click(screen.getByRole("button", { name: "Limpar quadro" }));
		expect(dispatch).toHaveBeenCalledWith({
			type: "frame",
			action: { type: "clear" },
		});
	});

	it("o canvas edita o quadro selecionado", () => {
		const { dispatch } = setup();
		fireEvent.pointerDown(
			screen.getByRole("button", { name: "Pixel linha 1, coluna 1" }),
		);
		expect(dispatch).toHaveBeenCalledWith({
			type: "frame",
			action: { type: "set", row: 0, col: 0, value: true },
		});
	});

	it("na prévia o botão vira Parar e o canvas não despacha edições", () => {
		vi.useFakeTimers();
		const { dispatch } = setup();
		fireEvent.click(screen.getByRole("button", { name: "Prévia" }));
		const parar = screen.getByRole("button", { name: "Parar" });
		fireEvent.pointerDown(
			screen.getByRole("button", { name: "Pixel linha 1, coluna 1" }),
		);
		expect(dispatch).not.toHaveBeenCalled();
		fireEvent.click(parar);
		expect(screen.getByRole("button", { name: "Prévia" })).toBeInTheDocument();
	});

	it("na prévia, Limpar quadro fica aria-disabled e não despacha", () => {
		vi.useFakeTimers();
		const { dispatch } = setup();
		fireEvent.click(screen.getByRole("button", { name: "Prévia" }));
		const limpar = screen.getByRole("button", { name: "Limpar quadro" });
		expect(limpar).toHaveAttribute("aria-disabled", "true");
		fireEvent.click(limpar);
		expect(dispatch).not.toHaveBeenCalled();
	});

	it("na prévia, o canvas ignora edição por teclado", () => {
		vi.useFakeTimers();
		const { dispatch } = setup();
		fireEvent.click(screen.getByRole("button", { name: "Prévia" }));
		const pixel = screen.getByRole("button", {
			name: "Pixel linha 1, coluna 1",
		});
		fireEvent.keyDown(pixel, { key: " " });
		fireEvent.keyDown(pixel, { key: "Enter" });
		fireEvent.click(pixel);
		expect(dispatch).not.toHaveBeenCalled();
	});

	it("a prévia termina sozinha", () => {
		vi.useFakeTimers();
		setup();
		fireEvent.click(screen.getByRole("button", { name: "Prévia" }));
		act(() => {
			vi.advanceTimersByTime(1000);
		});
		expect(screen.getByRole("button", { name: "Prévia" })).toBeInTheDocument();
	});
});
