import { MODAL_PRIMARY_BUTTON, Modal } from "./Modal";

type ErrorModalProps = {
	/** Mensagem já traduzida; `null` mantém o modal fechado. */
	message: string | null;
	onClose: () => void;
};

export function ErrorModal({ message, onClose }: ErrorModalProps) {
	return (
		<Modal
			open={message !== null}
			title="Algo deu errado"
			role="alertdialog"
			onClose={onClose}
		>
			<p className="text-sm text-red-700">{message}</p>
			<button type="button" onClick={onClose} className={MODAL_PRIMARY_BUTTON}>
				Fechar
			</button>
		</Modal>
	);
}
