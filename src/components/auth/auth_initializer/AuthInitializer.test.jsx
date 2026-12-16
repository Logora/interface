import { AuthProvider, useAuth } from "@logora/debate/auth/use_auth";
import { httpClient } from "@logora/debate/data/http_client";
import { ConfigProvider } from "@logora/debate/data/config_provider";
import { DataProviderContext } from "@logora/debate/data/data_provider";
import { ToastProvider } from "@logora/debate/dialog/toast_provider";
import { act, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { IntlProvider } from "react-intl";
import { AuthInitializer, decodeJwtPayload } from "./AuthInitializer";

vi.mock("@logora/debate/data/http_client", () => ({
	httpClient: { post: vi.fn(), interceptors: { request: { use: vi.fn(), eject: vi.fn() }, response: { use: vi.fn(), eject: vi.fn() } } },
}));
vi.mock("@logora/debate/hooks/use_auth_required", () => ({ useAuthRequired: () => vi.fn() }));
vi.mock("@logora/debate/user/onboarding_modal", () => ({
	saveOnboardingBeforeLogin: vi.fn(),
	OnboardingModal: ({ onConsentConfirmed }) => (
		<button data-testid="onboarding-modal" onClick={() => onConsentConfirmed(null, { accepts_terms: true })} />
	),
}));

const base64Url = (value) =>
        btoa(JSON.stringify(value))
                .replace(/\+/g, "-")
                .replace(/\//g, "_")
                .replace(/=+$/, "");

describe("decodeJwtPayload", () => {
        it("decodes a JWT payload with user profile fields", () => {
                const token = `${base64Url({ alg: "HS256" })}.${base64Url({
                        first_name: "Jane",
                        last_name: "Doe",
                        image_url: "https://example.com/a.png",
                })}.signature`;

                expect(decodeJwtPayload(token)).toEqual({
                        first_name: "Jane",
                        last_name: "Doe",
                        image_url: "https://example.com/a.png",
                });
        });

        it("decodes UTF-8 characters in the payload", () => {
                const payload = Buffer.from(JSON.stringify({ first_name: "Hélène", last_name: "Müller-Çelik" })).toString("base64url");
                expect(decodeJwtPayload(`header.${payload}.signature`)).toEqual({ first_name: "Hélène", last_name: "Müller-Çelik" });
        });

        it("returns null for an invalid token", () => {
                expect(decodeJwtPayload("not-a-jwt")).toBeNull();
                expect(decodeJwtPayload("header.%%invalid%%payload")).toBeNull();
        });

        it("returns null when the token is missing", () => {
                expect(decodeJwtPayload(null)).toBeNull();
                expect(decodeJwtPayload(undefined)).toBeNull();
                expect(decodeJwtPayload("")).toBeNull();
        });
});

describe("AuthInitializer with showOnboardingBeforeLogin", () => {
	const assertion = `${base64Url({ alg: "HS256" })}.${base64Url({ first_name: "Jane", last_name: "Doe" })}.sig`;
	const config = { shortname: "myapp", auth: { type: "jwt", showOnboardingBeforeLogin: true } };

	const AuthStateDisplay = () => {
		const { authError, isLoggedIn, isLoggingIn } = useAuth();
		return (
			<div>
				<span data-testid="is-logging-in">{isLoggingIn ? "true" : "false"}</span>
				<span data-testid="is-logged-in">{isLoggedIn ? "true" : "false"}</span>
				<span data-testid="auth-error">{authError ? "true" : "false"}</span>
			</div>
		);
	};

	const renderInitializer = (dataProvider, token = assertion, options = {}) =>
		render(
			<IntlProvider locale="en">
				<ConfigProvider config={options.config || config}>
					<DataProviderContext.Provider value={{ dataProvider }}>
						<ToastProvider>
							<AuthProvider>
								<AuthInitializer
									authUrl="https://auth.com/"
									authType={options.authType || "jwt"}
									provider="myapp"
									assertion={token}
								/>
								<AuthStateDisplay />
							</AuthProvider>
						</ToastProvider>
					</DataProviderContext.Provider>
				</ConfigProvider>
			</IntlProvider>,
		);

	const me = () => ({ getOneWithToken: vi.fn().mockResolvedValue({ data: { success: true, data: { resource: { slug: "jane" } } } }) });

	beforeAll(() => {
		Object.defineProperty(window, "matchMedia", {
			writable: true,
			value: vi.fn().mockImplementation((query) => ({
				matches: false,
				media: query,
				onchange: null,
				addListener: vi.fn(),
				removeListener: vi.fn(),
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
				dispatchEvent: vi.fn(),
			})),
		});
	});

	beforeEach(() => {
		vi.clearAllMocks();
		localStorage.clear();
	});

	it("logs in an existing user without showing the modal", async () => {
		httpClient.post.mockResolvedValue({ data: { access_token: "t", created_at: 0, expires_in: 3600 } });
		const dataProvider = me();
		renderInitializer(dataProvider);

		await waitFor(() => expect(dataProvider.getOneWithToken).toHaveBeenCalled());
		expect(httpClient.post).toHaveBeenCalledWith("https://auth.com/", expect.objectContaining({ create_user: false }));
		expect(screen.queryByTestId("onboarding-modal")).toBeNull();
	});

	it("shows the modal for a new user, then creates the account after consent", async () => {
		httpClient.post
			.mockRejectedValueOnce({ response: { data: { error: "invalid_grant", error_description: "user_not_found" } } })
			.mockResolvedValueOnce({ data: { access_token: "t", created_at: 0, expires_in: 3600 } });
		const dataProvider = me();
		renderInitializer(dataProvider);

		await screen.findByTestId("onboarding-modal");
		expect(dataProvider.getOneWithToken).not.toHaveBeenCalled();

		await act(async () => screen.getByTestId("onboarding-modal").click());

		await waitFor(() => expect(dataProvider.getOneWithToken).toHaveBeenCalled());
		expect(httpClient.post).toHaveBeenCalledTimes(2);
		expect(httpClient.post.mock.calls[1][1]).not.toHaveProperty("create_user");
		expect(screen.queryByTestId("onboarding-modal")).toBeNull();
	});

	it("shows an error toast when account creation fails after consent", async () => {
		httpClient.post
			.mockRejectedValueOnce({ response: { data: { error: "invalid_grant", error_description: "user_not_found" } } })
			.mockRejectedValueOnce({
				response: {
					status: 400,
					data: { error: "invalid_grant", error_description: "email_unavailable" },
				},
			});
		const dataProvider = me();
		renderInitializer(dataProvider);

		await screen.findByTestId("onboarding-modal");
		await act(async () => screen.getByTestId("onboarding-modal").click());

		const toastMessages = await screen.findAllByText(
			"An error occurred during sign in. Please try again in a few moments.",
		);
		expect(toastMessages.length).toBeGreaterThan(0);
		expect(httpClient.post).toHaveBeenCalledTimes(2);
		expect(dataProvider.getOneWithToken).not.toHaveBeenCalled();
		expect(screen.getByTestId("is-logging-in").textContent).toBe("false");
		expect(screen.getByTestId("is-logged-in").textContent).toBe("false");
		expect(screen.getByTestId("auth-error").textContent).toBe("true");
	});

	it("does not show the modal on other login errors", async () => {
		httpClient.post.mockRejectedValue({ response: { data: { error: "invalid_grant", error_description: "expired" } } });
		renderInitializer(me());

		await waitFor(() => expect(httpClient.post).toHaveBeenCalled());
		expect(screen.queryByTestId("onboarding-modal")).toBeNull();
	});

	describe("returning visits after signing up", () => {
		const tokenWithSignature = (signature) =>
			`${base64Url({ alg: "HS256" })}.${base64Url({ first_name: "Jane", last_name: "Doe" })}.${signature}`;
		const tokenResponse = { data: { access_token: "t", created_at: 0, expires_in: 3600 } };

		const signUp = async (token) => {
			httpClient.post
				.mockRejectedValueOnce({ response: { data: { error: "invalid_grant", error_description: "user_not_found" } } })
				.mockResolvedValueOnce(tokenResponse);
			const dataProvider = me();
			const view = renderInitializer(dataProvider, token);
			await screen.findByTestId("onboarding-modal");
			await act(async () => screen.getByTestId("onboarding-modal").click());
			await waitFor(() => expect(dataProvider.getOneWithToken).toHaveBeenCalled());
			view.unmount();
			vi.clearAllMocks();
		};

		it("does not show the modal again when the JWT is identical", async () => {
			const token = tokenWithSignature("sig-1");
			await signUp(token);

			const dataProvider = me();
			renderInitializer(dataProvider, token);

			await waitFor(() => expect(dataProvider.getOneWithToken).toHaveBeenCalled());
			expect(httpClient.post).not.toHaveBeenCalled();
			expect(screen.queryByTestId("onboarding-modal")).toBeNull();
		});

		it("does not show the modal again when the identity provider reissues the JWT with another signature", async () => {
			await signUp(tokenWithSignature("sig-1"));

			httpClient.post.mockResolvedValue(tokenResponse);
			const dataProvider = me();
			renderInitializer(dataProvider, tokenWithSignature("sig-2"));

			await waitFor(() => expect(dataProvider.getOneWithToken).toHaveBeenCalled());
			expect(httpClient.post).toHaveBeenCalledWith(
				"https://auth.com/",
				expect.objectContaining({ create_user: false, session_id: "sig-2" }),
			);
			expect(screen.queryByTestId("onboarding-modal")).toBeNull();
		});

		it("shows the modal again if the API does not recognise the existing account", async () => {
			await signUp(tokenWithSignature("sig-1"));

			httpClient.post.mockRejectedValue({ response: { data: { error: "invalid_grant", error_description: "user_not_found" } } });
			renderInitializer(me(), tokenWithSignature("sig-2"));

			expect(await screen.findByTestId("onboarding-modal")).toBeTruthy();
		});
	});
});

describe("AuthInitializer with oauth2_server", () => {
	const oauthConfig = { shortname: "myapp", auth: { type: "oauth2_server" } };

	beforeEach(() => {
		vi.clearAllMocks();
		localStorage.clear();
		window.history.replaceState({}, "", "/?code=sso-code");
	});

	afterEach(() => {
		window.history.replaceState({}, "", "/");
	});

	it("shows a toast when the SSO token exchange fails", async () => {
		httpClient.post.mockRejectedValue({
			response: {
				status: 400,
				data: { error: "invalid_grant", error_description: "email_unavailable" },
			},
		});
		const dataProvider = { getOneWithToken: vi.fn() };

		render(
			<IntlProvider locale="en">
				<ConfigProvider config={oauthConfig}>
					<DataProviderContext.Provider value={{ dataProvider }}>
						<ToastProvider>
							<AuthProvider>
								<AuthInitializer
									authUrl="https://auth.com/"
									authType="oauth2_server"
									provider="myapp"
								/>
							</AuthProvider>
						</ToastProvider>
					</DataProviderContext.Provider>
				</ConfigProvider>
			</IntlProvider>,
		);

		await waitFor(() => expect(httpClient.post).toHaveBeenCalled());
		const toastMessages = await screen.findAllByText(
			"An error occurred during sign in. Please try again in a few moments.",
		);
		expect(toastMessages.length).toBeGreaterThan(0);
		expect(dataProvider.getOneWithToken).not.toHaveBeenCalled();
	});
});
