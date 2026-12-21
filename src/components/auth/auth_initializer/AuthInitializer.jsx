import { AuthProviderFactory } from "@logora/debate/auth/providers";
import { authTokenHandler, useAuth, useAuthActions } from "@logora/debate/auth/use_auth";
import { useAuthInterceptor } from "@logora/debate/auth/use_auth";
import { httpClient } from "@logora/debate/data/http_client";
import { useConfig } from "@logora/debate/data/config_provider";
import { OnboardingModal, saveOnboardingBeforeLogin } from "@logora/debate/user/onboarding_modal";
import { useAuthRequired } from "@logora/debate/hooks/use_auth_required";
import { useToast } from "@logora/debate/dialog/toast_provider";
import React, { useState, useEffect } from "react";
import { useIntl } from "react-intl";

const base64UrlDecode = (str) => {
	const base64 = str.replace(/-/g, "+").replace(/_/g, "/");
	const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
	return new TextDecoder().decode(Uint8Array.from(atob(padded), (c) => c.charCodeAt(0)));
};

export const decodeJwtPayload = (token) => {
	if (!token || typeof token !== "string") {
		return null;
	}
	const parts = token.split(".");
	if (parts.length < 2) {
		return null;
	}
	try {
		return JSON.parse(base64UrlDecode(parts[1]));
	} catch (_error) {
		return null;
	}
};

const getDataFromPayload = (payload, mapping) => {
	if (!payload || typeof payload !== "object") {
		return {};
	}
	const mappingConfig = mapping || {};
	const get = (attr) => {
		const path = mappingConfig[attr];
		if (typeof path === "string" && path.length > 0) {
			return path.split(".").reduce((acc, key) => (acc == null ? acc : acc[key]), payload);
		}
		return payload[attr];
	};
	return {
		first_name: get("first_name"),
		last_name: get("last_name"),
		image_url: get("image_url"),
	};
};

export const AuthInitializer = ({ authUrl, authType, provider, assertion }) => {
	const tokenKey = "logora_user_token";
	const config = useConfig();
	useAuthInterceptor(httpClient, authUrl, tokenKey);

	const initialUserProfile = getDataFromPayload(
		decodeJwtPayload(assertion),
		config.auth?.userProfileMapping,
	);

	const [showOnboardingModal, setShowOnboardingModal] = useState(false);

	const {
		setAuthError,
		setIsLoggedIn,
		setIsLoggingIn,
		setCurrentUser,
	} = useAuth();
	const intl = useIntl();
	const { toast } = useToast() || {};
	const { getToken, removeToken, fetchToken } = authTokenHandler(
		httpClient,
		authUrl,
		tokenKey,
	);
	const { loginUser, logoutUser, fetchUser } = useAuthActions(
		httpClient,
		authUrl,
		tokenKey,
	);
	const requireAuthentication = useAuthRequired();

	useEffect(() => {
		checkAuth();
	}, []);

	useEffect(() => {
		if (typeof window !== "undefined") {
			window.addEventListener("logora:authentication:require", requireAuthentication);
			window.addEventListener("logora:authentication:refresh", checkAuth);
			return () => {
				window.removeEventListener("logora:authentication:require", requireAuthentication);
				window.removeEventListener("logora:authentication:refresh", checkAuth);
			};
		}
	}, []);

	const showAuthErrorToast = () => {
		toast?.(
			intl.formatMessage({
				id: "auth.sso_form.error",
				defaultMessage:
					"An error occurred during sign in. Please try again in a few moments.",
			}),
			{ type: "error" },
		);
	};

	const resetAuthState = () => {
		setIsLoggedIn(false);
		setIsLoggingIn(false);
		setCurrentUser({});
		removeToken();
	};

	const checkAuth = () => {
		const authProvider = getAuthProvider();
		const tokenObject = getToken();
		if (!!tokenObject) {
			const currentSessionId = tokenObject.session_id;
			if (authProvider.isSameUser(currentSessionId)) {
				fetchUser();
			} else {
				removeToken();
				initAuth(authProvider);
			}
		} else {
			initAuth(authProvider);
		}
	};

	const initAuth = (authProvider) => {
		if (authProvider.shouldInitAuth()) {
			const authParams = authProvider.getAuthorizationParams();
			if (authParams) {
				const isJWT = authType !== "social" && authType !== "oauth2_server";
				if (isJWT && config.auth?.showOnboardingBeforeLogin === true) {
					// Log in existing users only; the account is created after consent in handleConsentConfirmed
					setAuthError(false);
					setIsLoggingIn(true);
					fetchToken({ ...authParams, create_user: false })
						.then(() => fetchUser())
						.then((result) => {
							if (result?.error) {
								showAuthErrorToast();
							}
						})
						.catch((error) => {
							if (error?.response?.data?.error_description === "user_not_found") {
								setShowOnboardingModal(true);
							} else {
								setAuthError(error);
								resetAuthState();
								showAuthErrorToast();
							}
						});
					return;
				}
				loginUser(authParams).then((result) => {
					if (result?.error) {
						showAuthErrorToast();
					}
				});
			}
		} else {
			logoutUser();
		}
	};

	const handleConsentConfirmed = (_formData, data) => {
		const authProvider = getAuthProvider();
		const authParams = authProvider.getAuthorizationParams();
		saveOnboardingBeforeLogin(config.shortname, data);
		setShowOnboardingModal(false);
		const loginPromise = loginUser(authParams);
		if (!loginPromise) {
			showAuthErrorToast();
			return;
		}
		loginPromise.then((result) => {
			if (result?.error) {
				showAuthErrorToast();
			}
		});
	};

	const getAuthProvider = () => {
		return AuthProviderFactory.create(authType, provider, assertion);
	};

	return (
		<>
			{showOnboardingModal && (
				<OnboardingModal
					pendingAuth={true}
					onConsentConfirmed={handleConsentConfirmed}
					showCloseButton={config.auth?.allowCloseOnboardingBeforeLogin === true}
					onClose={() => setShowOnboardingModal(false)}
					showTerms={config.auth?.hideCgu !== true}
					showEmailConsent={config.auth?.showEmailConsent}
					initialFirstName={initialUserProfile.first_name}
					initialLastName={initialUserProfile.last_name}
					initialImageUrl={initialUserProfile.image_url}
					termsUrl={
						config.provider?.cguUrl ||
						"https://www.logora.com/blog-posts/cgu"
					}
					privacyUrl={
						config.provider?.privacyUrl ||
						"https://www.logora.com/blog-posts/privacy-policy"
					}
				/>
			)}
		</>
	);
};
