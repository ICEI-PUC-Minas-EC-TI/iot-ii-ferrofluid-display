import { act, renderHook } from "@testing-library/react";
import { createFrame } from "./frame";
import { SUCCESS_RESET_MS, useSendFrame } from "./useSendFrame";

const frame = createFrame(2, 2);

describe("useSendFrame", () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it("vai de idle a sending a success e volta a idle", async () => {
		const send = vi.fn().mockResolvedValue(undefined);
		const { result } = renderHook(() => useSendFrame(send));
		expect(result.current.status).toBe("idle");

		let promessa: Promise<void> = Promise.resolve();
		act(() => {
			promessa = result.current.send(frame, 2, 2);
		});
		expect(result.current.status).toBe("sending");

		await act(async () => {
			await promessa;
		});
		expect(result.current.status).toBe("success");
		expect(send).toHaveBeenCalledWith(frame, 2, 2);

		act(() => {
			vi.advanceTimersByTime(SUCCESS_RESET_MS);
		});
		expect(result.current.status).toBe("idle");
	});

	it("vai a error quando o envio rejeita e se recupera no envio seguinte", async () => {
		const send = vi
			.fn()
			.mockRejectedValueOnce(new Error("falhou"))
			.mockResolvedValueOnce(undefined);
		const { result } = renderHook(() => useSendFrame(send));

		await act(async () => {
			await result.current.send(frame, 2, 2);
		});
		expect(result.current.status).toBe("error");

		await act(async () => {
			await result.current.send(frame, 2, 2);
		});
		expect(result.current.status).toBe("success");
	});

	it("ignora chamadas enquanto envia", async () => {
		let resolver: () => void = () => {};
		const send = vi.fn().mockReturnValue(
			new Promise<void>((resolve) => {
				resolver = resolve;
			}),
		);
		const { result } = renderHook(() => useSendFrame(send));

		act(() => {
			result.current.send(frame, 2, 2);
		});
		act(() => {
			result.current.send(frame, 2, 2);
		});
		expect(send).toHaveBeenCalledTimes(1);

		await act(async () => {
			resolver();
		});
	});
});
