import { render, screen } from "@testing-library/react";
import React from "react";
import { WithAd } from "./WithAd";

describe("WithAd", () => {
	it("should render only children if path is empty", () => {
		render(
			<WithAd id={"ad-id"} adPath={""} sizes={[[300, 250]]}>
				<div>Hello world</div>
			</WithAd>,
		);

		expect(screen.getByText("Hello world")).toBeTruthy();
		expect(screen.queryByTestId("div-gpt-ad-ad-unit")).toBeNull();
	});

	it("should render children only if no index is passed", () => {
		render(
			<WithAd id={"ad-id"} adPath={"/6355419/Travel"} sizes={[[300, 250]]}>
				<div>Hello world</div>
			</WithAd>,
		);

		expect(screen.getByText("Hello world")).toBeTruthy();
		expect(screen.queryByTestId("div-gpt-ad-ad-id")).toBeNull();
	});

	it("should render children and ad unit if index and frequency match", () => {
		render(
			<WithAd
				id={"ad-id"}
				adPath={"/6355419/Travel"}
				sizes={[[300, 250]]}
				index={0}
				frequency={2}
			>
				<div>Hello world</div>
			</WithAd>,
		);

		expect(screen.getByText("Hello world")).toBeTruthy();
		expect(document.getElementById("div-gpt-ad-ad-id")).toBeTruthy();
	});

	it("should render children and ad unit with correct id", () => {
		render(
			<WithAd
				id={"ad-id"}
				adPath={"/6355419/Travel"}
				sizes={[[300, 250]]}
				index={12}
				frequency={4}
			>
				<div>Hello world</div>
			</WithAd>,
		);

		expect(screen.getByText("Hello world")).toBeTruthy();
		expect(document.getElementById("div-gpt-ad-ad-id-12")).toBeTruthy();
	});

	it("should render only children if index and frequency do not match", () => {
		render(
			<WithAd
				id={"ad-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				index={1}
				frequency={2}
			>
				<div>Hello world</div>
			</WithAd>,
		);

		expect(screen.getByText("Hello world")).toBeTruthy();
		expect(document.getElementById("div-gpt-ad-ad-id")).toBeNull();
	});

	it("should pass extra props to children", () => {
		render(
			<WithAd
				id={"ad-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				index={1}
				frequency={2}
				data-testid={"children-testid"}
			>
				<div>Hello world</div>
			</WithAd>,
		);

		expect(screen.getByText("Hello world")).toBeTruthy();
		expect(screen.getByTestId("children-testid")).toHaveTextContent(
			"Hello world",
		);
	});

	it("should not register any refresh listener by default", () => {
		const addEventListener = vi.fn();
		window.googletag = {
			cmd: { push: (fn) => fn() },
			defineSlot: vi.fn(() => ({
				getSlotElementId: () => "div-gpt-ad-ad-id-0",
				setTargeting: vi.fn(function () {
					return this;
				}),
				setConfig: vi.fn(),
				addService: vi.fn(function () {
					return this;
				}),
			})),
			display: vi.fn(),
			destroySlots: vi.fn(),
			pubads: () => ({
				getSlots: () => [],
				addEventListener,
				refresh: vi.fn(),
				isInitialLoadDisabled: () => false,
			}),
		};

		render(
			<WithAd
				id={"ad-id"}
				adPath={"/6355419/Travel"}
				sizes={[[300, 250]]}
				index={0}
				frequency={2}
			>
				<div>Hello world</div>
			</WithAd>,
		);

		expect(addEventListener).not.toHaveBeenCalled();
		delete window.googletag;
	});

	it("should forward the refresh opt-in to the ad unit", () => {
		const addEventListener = vi.fn();
		window.googletag = {
			cmd: { push: (fn) => fn() },
			defineSlot: vi.fn(() => ({
				getSlotElementId: () => "div-gpt-ad-ad-id-0",
				setTargeting: vi.fn(function () {
					return this;
				}),
				setConfig: vi.fn(),
				addService: vi.fn(function () {
					return this;
				}),
			})),
			display: vi.fn(),
			destroySlots: vi.fn(),
			pubads: () => ({
				getSlots: () => [],
				addEventListener,
				refresh: vi.fn(),
				isInitialLoadDisabled: () => false,
			}),
		};

		render(
			<WithAd
				id={"ad-id"}
				adPath={"/6355419/Travel"}
				sizes={[[300, 250]]}
				index={0}
				frequency={2}
				refresh={true}
			>
				<div>Hello world</div>
			</WithAd>,
		);

		expect(addEventListener).toHaveBeenCalledWith(
			"impressionViewable",
			expect.any(Function),
		);
		delete window.googletag;
	});

	it("should forward the lazyLoad opt-in to the ad unit", () => {
		const instances = [];
		class MockIntersectionObserver {
			constructor(callback, options) {
				this.callback = callback;
				this.options = options;
				this.observe = vi.fn();
				this.disconnect = vi.fn();
				instances.push(this);
			}
			trigger(isIntersecting) {
				this.callback([{ isIntersecting }]);
			}
		}
		globalThis.IntersectionObserver = MockIntersectionObserver;
		window.IntersectionObserver = MockIntersectionObserver;
		window.googletag = {
			cmd: { push: (fn) => fn() },
			defineSlot: vi.fn(() => ({
				getSlotElementId: () => "div-gpt-ad-ad-id-0",
				setTargeting: vi.fn(function () {
					return this;
				}),
				setConfig: vi.fn(),
				addService: vi.fn(function () {
					return this;
				}),
			})),
			display: vi.fn(),
			destroySlots: vi.fn(),
			pubads: () => ({
				getSlots: () => [],
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
				refresh: vi.fn(),
				isInitialLoadDisabled: () => false,
			}),
		};

		render(
			<WithAd
				id={"ad-id"}
				adPath={"/6355419/Travel"}
				sizes={[[300, 250]]}
				index={0}
				frequency={2}
				lazyLoad={true}
			>
				<div>Hello world</div>
			</WithAd>,
		);

		expect(instances).toHaveLength(1);
		expect(instances[0].options.rootMargin).toBe("200px 0px");
		expect(instances[0].observe).toHaveBeenCalledWith(
			document.getElementById("div-gpt-ad-ad-id"),
		);
		expect(window.googletag.defineSlot).not.toHaveBeenCalled();
		expect(window.googletag.display).not.toHaveBeenCalled();

		instances[0].trigger(true);

		expect(window.googletag.defineSlot).toHaveBeenCalledTimes(1);
		expect(window.googletag.display).toHaveBeenCalledTimes(1);
		delete globalThis.IntersectionObserver;
		delete window.IntersectionObserver;
		delete window.googletag;
	});
});
