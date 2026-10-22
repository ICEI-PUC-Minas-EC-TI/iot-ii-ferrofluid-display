import { createFrame } from "../features/display-control/frame";
import { SEND_DELAY_MS, sendFrame } from "./sendFrame";

describe("sendFrame (mock)", () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it("resolve só depois de SEND_DELAY_MS", async () => {
		let resolvido = false;
		sendFrame(createFrame(2, 2), 2, 2).then(() => {
			resolvido = true;
		});
		await vi.advanceTimersByTimeAsync(SEND_DELAY_MS - 1);
		expect(resolvido).toBe(false);
		await vi.advanceTimersByTimeAsync(1);
		expect(resolvido).toBe(true);
	});

	it("usa 600 ms de atraso", () => {
		expect(SEND_DELAY_MS).toBe(600);
	});
});
