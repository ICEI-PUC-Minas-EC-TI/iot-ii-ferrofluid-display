import { MODAL_PRIMARY_BUTTON, MODAL_SECONDARY_BUTTON, Modal } from "./Modal";

type ConfirmModalProps = {
	open: boolean;
	title: string;
	message: string;
	confirmLabel: string;
	onConfirm: () => void;
	onCancel: () => void;
};

export function ConfirmModal({
	open,
	title,
	message,
	confirmLabel,
	onConfirm,
	onCancel,
}: ConfirmModalProps) {
	return (
		<Modal open={open} title={title} role="alertdialog" onClose={onCancel}>
			<p className="text-sm text-neutral-800">{message}</p>
			<div className="flex gap-3">
				<button
					type="button"
					onClick={onCancel}
					className={MODAL_SECONDARY_BUTTON}
				>
					Cancelar
				</button>
				<button
					type="button"
					onClick={onConfirm}
					className={MODAL_PRIMARY_BUTTON}
				>
					{confirmLabel}
				</button>
			</div>
		</Modal>
	);
}
