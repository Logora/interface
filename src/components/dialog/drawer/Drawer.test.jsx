import { AuthContext } from "@logora/debate/auth/use_auth";
import { ConfigProvider } from "@logora/debate/data/config_provider";
import { ModalProvider } from "@logora/debate/dialog/modal";
import { ResponsiveProvider } from "@logora/debate/hooks/use_responsive";
import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { IntlProvider } from "react-intl";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { Drawer } from "./Drawer";
import { DefaultDrawer } from "./Drawer.stories";

describe("Drawer", () => {
	it("should open drawer when clicking on button", async () => {
		render(<DefaultDrawer />);

		const openButton = screen.getByTestId("open-button");

		expect(openButton).toBeTruthy();
	});
});

describe("Drawer scroll reset", () => {
	const Navigate = () => {
		const navigate = useNavigate();
		return (
			<>
				<button type="button" onClick={() => navigate("/page-2")}>
					next
				</button>
				<button type="button" onClick={() => navigate("/page-1#anchor")}>
					anchor
				</button>
				<button type="button" onClick={() => navigate("/page-2#argument_12")}>
					other page anchor
				</button>
			</>
		);
	};

	const renderDrawer = () =>
		render(
			<MemoryRouter initialEntries={["/page-1"]}>
				<ConfigProvider routes={{}} config={{ isDrawer: true, layout: {} }}>
					<AuthContext.Provider value={{ currentUser: {}, isLoggedIn: false }}>
						<ResponsiveProvider>
							<IntlProvider locale="en">
								<ModalProvider>
									<Drawer isOpen={true}>
										<Navigate />
									</Drawer>
								</ModalProvider>
							</IntlProvider>
						</ResponsiveProvider>
					</AuthContext.Provider>
				</ConfigProvider>
			</MemoryRouter>,
		);

	it("scrolls the drawer container back to top on navigation", () => {
		renderDrawer();
		const drawer = document.querySelector(".EZDrawer__container");
		drawer.scrollTop = 500;

		fireEvent.click(screen.getByText("next"));

		expect(drawer.scrollTop).toBe(0);
	});

	it("scrolls back to top when opening another page with an anchor", () => {
		renderDrawer();
		const drawer = document.querySelector(".EZDrawer__container");
		drawer.scrollTop = 500;

		fireEvent.click(screen.getByText("other page anchor"));

		expect(drawer.scrollTop).toBe(0);
	});

	it("keeps scroll position for an anchor on the same page", () => {
		renderDrawer();
		const drawer = document.querySelector(".EZDrawer__container");
		drawer.scrollTop = 500;

		fireEvent.click(screen.getByText("anchor"));

		expect(drawer.scrollTop).toBe(500);
	});
});
