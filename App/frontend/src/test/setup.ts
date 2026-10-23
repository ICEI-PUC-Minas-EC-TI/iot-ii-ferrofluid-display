import "@testing-library/jest-dom/vitest";

// O jsdom não tem estes observadores; o carrossel e o vidro dependem deles. Atribuição direta, e não
// `vi.stubGlobal`, porque os testes chamam `vi.unstubAllGlobals()`.
class NoopObserver {
	observe() {}
	unobserve() {}
	disconnect() {}
}
for (const name of ["ResizeObserver", "IntersectionObserver"])
	if (!(name in globalThis))
		Object.assign(globalThis, { [name]: NoopObserver });
