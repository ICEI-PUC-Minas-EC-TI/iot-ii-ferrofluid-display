import { installFakeApi } from "../test/fakeApi";
import { getHistory } from "./frames";
import { sendFrame } from "./sendFrame";

afterEach(() => vi.unstubAllGlobals());

describe("getHistory", () => {
	it("começa vazio", async () => {
		installFakeApi();
		await expect(getHistory()).resolves.toEqual([]);
	});

	it("devolve os quadros enviados, do mais recente ao mais antigo", async () => {
		installFakeApi({ display: { rows: 1, columns: 2 } });
		await sendFrame([[true, false]], 1, 2);
		await sendFrame([[false, true]], 1, 2);
		const history = await getHistory();
		expect(history.map((entry) => entry.data)).toEqual([
			[0, 1],
			[1, 0],
		]);
		expect(history[0]).toMatchObject({ rows: 1, columns: 2 });
	});
});
