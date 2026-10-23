import { installFakeApi } from "../test/fakeApi";
import { getDisplay } from "./display";

afterEach(() => vi.unstubAllGlobals());

describe("getDisplay", () => {
	it("devolve as dimensões do display", async () => {
		installFakeApi({ display: { rows: 8, columns: 12 } });
		await expect(getDisplay()).resolves.toEqual({ rows: 8, columns: 12 });
	});
});
