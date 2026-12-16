import { useAuth } from "@logora/debate/auth/use_auth";
import { ConfigContext } from "@logora/debate/data/config_provider";
import { useModal } from "@logora/debate/dialog/modal";
import React, { createContext, useContext, lazy, Suspense } from "react";
import { useLocation } from "react-router";
import { matchPath } from "react-router-dom";
const AuthModal = lazy(() => import("@logora/debate/auth/auth_modal").then(m => ({ default: m.AuthModal })));
const SubscriptionModal = lazy(() => import("@logora/debate/auth/subscription_modal").then(m => ({ default: m.SubscriptionModal })));

export const ModuleContext = createContext(null);

const ROUTE_MODULES = {
	commentShowLocation: "comments",
	debateShowLocation: "debate",
	consultationShowLocation: "consultation",
};

export const isSubscriptionRequired = (
	config,
	module,
	isLoggedIn,
	currentUser,
) =>
	Boolean(
		isLoggedIn &&
			module &&
			config?.[module]?.subscribersOnly === true &&
			currentUser?.is_subscriber !== true,
	);

export const useCurrentModule = () => {
	const module = useContext(ModuleContext);
	const { routes } = useContext(ConfigContext) || {};
	const { pathname } = useLocation();

	if (module) {
		return module;
	}
	const match = Object.entries(ROUTE_MODULES).find(
		([routeName]) =>
			routes?.[routeName]?.path &&
			matchPath(`${routes[routeName].path}/*`, pathname),
	);
	return match ? match[1] : null;
};

export const useSubscriptionRequired = () => {
	const { config } = useContext(ConfigContext);
	const module = useContext(ModuleContext);
	const { isLoggedIn, currentUser } = useAuth() || {};

	return isSubscriptionRequired(config, module, isLoggedIn, currentUser);
};

export const useAuthRequired = () => {
	const { config } = useContext(ConfigContext);
	const module = useContext(ModuleContext);
	const { isLoggedIn } = useAuth() || {};
	const subscriptionRequired = useSubscriptionRequired();
	const { showModal } = useModal();
	const moduleConfig = module ? config?.[module] : null;
	// Visitors on a subscribers-only module are asked to subscribe first, with a link to log in.
	const visitorOnRestrictedModule =
		!isLoggedIn && moduleConfig?.subscribersOnly === true;

	const requireAuthentication = (modalParams = {}) => {
		if (subscriptionRequired || visitorOnRestrictedModule) {
			if (typeof window !== "undefined") {
				window.dispatchEvent(
					new CustomEvent("logora:subscription:requested", {
						detail: { module, redirectUrl: window.location.href },
					}),
				);
			}
			if (config?.auth?.disableSubscriptionModal === true) {
				return;
			}
			showModal(
				<Suspense fallback={null}>
					<SubscriptionModal
						{...moduleConfig?.subscriptionModal}
						onLogin={
							visitorOnRestrictedModule
								? () => requireLogin(modalParams)
								: undefined
						}
					/>
				</Suspense>,
			);
			return;
		}
		requireLogin(modalParams);
	};

	const requireLogin = (modalParams = {}) => {
		if (typeof window !== "undefined") {
			window.dispatchEvent(
				new CustomEvent("LOGORA::authenticationRequired", {
					detail: { redirectUrl: window.location.href },
				}),
			);
			window.dispatchEvent(
				new CustomEvent("logora:authentication:requested", {
					detail: { redirectUrl: window.location.href },
				}),
			);
		}
		if (config?.auth?.disableLoginModal === true) {
			return;
		}
		showModal(
			<Suspense fallback={null}>
				<AuthModal {...modalParams} />
			</Suspense>,
		);
	};

	return requireAuthentication;
};
