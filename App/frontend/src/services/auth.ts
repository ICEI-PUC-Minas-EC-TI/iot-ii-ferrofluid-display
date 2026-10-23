import type { Session } from "../features/auth/session";
import { apiFetch } from "./api";

export type SignupData = { email: string; username: string; password: string };

export type Login = (
	identifier: string,
	password: string,
	remember: boolean,
) => Promise<Session>;
export type Signup = (data: SignupData) => Promise<void>;

export const login: Login = (identifier, password, remember) =>
	apiFetch<Session>("/auth/login", {
		method: "POST",
		body: { identifier, password, remember },
	});

export const signup: Signup = async (data) => {
	await apiFetch("/auth/signup", { method: "POST", body: data });
};
