import { act, render } from "@testing-library/react";
import React from "react";
import { AdUnit, LAZY_LOAD_ROOT_MARGIN } from "./AdUnit";

const createSlot = (elementId) => {
	const targeting = {};
	const slot = {
		getSlotElementId: () => elementId,
		getTargeting: (key) => targeting[key] || [],
		setTargeting: vi.fn((key, value) => {
			targeting[key] = value;
			return slot;
		}),
		setConfig: vi.fn(),
		addService: vi.fn(() => slot),
	};
	return slot;
};

const setupGpt = (initialSlots = []) => {
	const state = { slots: [...initialSlots], listeners: {} };
	const pubads = {
		getSlots: () => state.slots,
		refresh: vi.fn(),
		isInitialLoadDisabled: () => false,
		addEventListener: vi.fn((type, handler) => {
			state.listeners[type] = [...(state.listeners[type] || []), handler];
		}),
		removeEventListener: vi.fn((type, handler) => {
			state.listeners[type] = (state.listeners[type] || []).filter(
				(h) => h !== handler,
			);
		}),
	};
	window.googletag = {
		cmd: { push: (fn) => fn() },
		defineSlot: vi.fn((path, sizes, id) => {
			const slot = createSlot(id);
			state.slots.push(slot);
			return slot;
		}),
		display: vi.fn(),
		destroySlots: vi.fn((slots) => {
			state.slots = state.slots.filter((s) => !slots.includes(s));
		}),
		pubads: () => pubads,
		enableServices: vi.fn(),
	};
	state.pubads = pubads;
	return state;
};

const fireImpressionViewable = (state, slot) => {
	(state.listeners.impressionViewable || []).forEach((handler) =>
		handler({ slot }),
	);
};

const setupIntersectionObserver = () => {
	const instances = [];
	class MockIntersectionObserver {
		constructor(callback, options) {
			this.callback = callback;
			this.options = options;
			this.observe = vi.fn();
			this.disconnect = vi.fn();
			this.unobserve = vi.fn();
			instances.push(this);
		}
		trigger(isIntersecting) {
			this.callback([{ isIntersecting }]);
		}
	}
	globalThis.IntersectionObserver = MockIntersectionObserver;
	window.IntersectionObserver = MockIntersectionObserver;
	return instances;
};

describe("AdUnit", () => {
	beforeEach(() => {
		document.body.innerHTML = "";
		Object.defineProperty(document, "visibilityState", {
			configurable: true,
			value: "visible",
		});
	});

	afterEach(() => {
		vi.useRealTimers();
		delete window.googletag;
		delete globalThis.IntersectionObserver;
		delete window.IntersectionObserver;
	});

	it("should render nothing if id is empty", () => {
		const { container } = render(
			<AdUnit id={""} adPath={"/path"} sizes={[[300, 250]]} />,
		);

		expect(container).toBeEmptyDOMElement();
	});

	it("should render nothing if adPath is empty", () => {
		const { container } = render(
			<AdUnit id={"div-id"} adPath={""} sizes={[[300, 250]]} />,
		);

		expect(container).toBeEmptyDOMElement();
	});

	it("should render div if correct props are passed", () => {
		const adPath = "/path";
		const id = "slot-id";

		const { container } = render(
			<AdUnit id={id} adPath={adPath} sizes={[[300, 250]]} />,
		);

		expect(container.firstChild?.firstChild.id).toBe(`div-gpt-ad-${id}`);
	});

	it("should set didomi script if consent is true", () => {
		const adPath = "/path";
		const id = "slot-id";

		const { container } = render(
			<AdUnit id={id} adPath={adPath} sizes={[[300, 250]]} enableDidomi />,
		);

		expect(container.firstChild.tagName).toBe("SCRIPT");
		expect(container.firstChild.type).toBe("didomi/html");
		expect(container.firstChild.getAttribute("data-vendor")).toBe(
			"didomi:google",
		);
		expect(container.firstChild?.firstChild?.firstChild.id).toBe(
			`div-gpt-ad-${id}`,
		);
	});

	it("should define its own slot and display it once without refreshing", () => {
		const state = setupGpt();

		render(<AdUnit id={"slot-id"} adPath={"/path"} sizes={[[300, 250]]} />);

		expect(window.googletag.defineSlot).toHaveBeenCalledTimes(1);
		expect(window.googletag.display).toHaveBeenCalledTimes(1);
		expect(window.googletag.display).toHaveBeenCalledWith("div-gpt-ad-slot-id");
		const slot = state.slots[0];
		expect(slot.setTargeting).toHaveBeenCalledWith("origine", ["logora"]);
		expect(slot.addService).toHaveBeenCalledTimes(1);
		expect(state.pubads.refresh).not.toHaveBeenCalled();
		expect(state.pubads.addEventListener).not.toHaveBeenCalled();
	});

	it("should destroy a stale slot on the same div instead of redefining", () => {
		const stale = createSlot("div-gpt-ad-slot-id");
		const state = setupGpt([stale]);

		render(<AdUnit id={"slot-id"} adPath={"/path"} sizes={[[300, 250]]} />);

		expect(window.googletag.destroySlots).toHaveBeenCalledWith([stale]);
		expect(state.slots).toHaveLength(1);
		expect(state.slots[0]).not.toBe(stale);
		expect(window.googletag.display).toHaveBeenCalledTimes(1);
	});

	it("should refresh only its own slot after 30s on a viewable impression", () => {
		vi.useFakeTimers();
		const state = setupGpt();
		const thirdPartySlot = createSlot("publisher-slot");

		render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
			/>,
		);
		const ownSlot = state.slots[0];

		fireImpressionViewable(state, thirdPartySlot);
		vi.advanceTimersByTime(60000);
		expect(state.pubads.refresh).not.toHaveBeenCalled();

		fireImpressionViewable(state, ownSlot);
		vi.advanceTimersByTime(29999);
		expect(state.pubads.refresh).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(state.pubads.refresh).toHaveBeenCalledTimes(1);
		expect(state.pubads.refresh).toHaveBeenCalledWith([ownSlot]);
	});

	it("should clamp the refresh interval to a 30s minimum", () => {
		vi.useFakeTimers();
		const state = setupGpt();

		render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
				refreshInterval={8000}
			/>,
		);

		fireImpressionViewable(state, state.slots[0]);
		vi.advanceTimersByTime(8000);
		expect(state.pubads.refresh).not.toHaveBeenCalled();
		vi.advanceTimersByTime(22000);
		expect(state.pubads.refresh).toHaveBeenCalledTimes(1);
	});

	it("should not refresh when the tab is hidden at timer expiry", () => {
		vi.useFakeTimers();
		const state = setupGpt();

		render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
			/>,
		);
		const ownSlot = state.slots[0];
		fireImpressionViewable(state, ownSlot);

		Object.defineProperty(document, "visibilityState", {
			configurable: true,
			value: "hidden",
		});
		vi.advanceTimersByTime(30000);
		expect(state.pubads.refresh).not.toHaveBeenCalled();

		vi.advanceTimersByTime(60000);
		expect(state.pubads.refresh).not.toHaveBeenCalled();

		Object.defineProperty(document, "visibilityState", {
			configurable: true,
			value: "visible",
		});
		fireImpressionViewable(state, ownSlot);
		vi.advanceTimersByTime(30000);
		expect(state.pubads.refresh).toHaveBeenCalledTimes(1);
		expect(state.pubads.refresh).toHaveBeenCalledWith([ownSlot]);
	});

	it("should arm a refresh cycle when refresh is enabled on a displayed slot", () => {
		vi.useFakeTimers();
		const state = setupGpt();

		const { rerender } = render(
			<AdUnit id={"slot-id"} adPath={"/path"} sizes={[[300, 250]]} />,
		);
		rerender(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
			/>,
		);

		vi.advanceTimersByTime(30000);
		expect(state.pubads.refresh).toHaveBeenCalledTimes(1);
		expect(state.pubads.refresh).toHaveBeenCalledWith([state.slots[0]]);
	});

	it("should take a refresh prop enabled after mount into account", () => {
		vi.useFakeTimers();
		const state = setupGpt();

		const { rerender } = render(
			<AdUnit id={"slot-id"} adPath={"/path"} sizes={[[300, 250]]} />,
		);
		expect(state.pubads.addEventListener).not.toHaveBeenCalled();

		rerender(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
			/>,
		);
		expect(window.googletag.defineSlot).toHaveBeenCalledTimes(1);

		fireImpressionViewable(state, state.slots[0]);
		vi.advanceTimersByTime(30000);
		expect(state.pubads.refresh).toHaveBeenCalledTimes(1);
	});

	it("should refresh once immediately when the page disabled initial load", () => {
		const state = setupGpt();
		state.pubads.isInitialLoadDisabled = () => true;

		render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
			/>,
		);

		expect(window.googletag.display).toHaveBeenCalledTimes(1);
		expect(state.pubads.refresh).toHaveBeenCalledTimes(1);
		expect(state.pubads.refresh).toHaveBeenCalledWith([state.slots[0]]);
		expect(state.pubads.addEventListener).not.toHaveBeenCalled();
	});

	it("should resume the deferred refresh when the tab becomes visible again", () => {
		vi.useFakeTimers();
		const state = setupGpt();

		render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
			/>,
		);
		const ownSlot = state.slots[0];
		fireImpressionViewable(state, ownSlot);

		Object.defineProperty(document, "visibilityState", {
			configurable: true,
			value: "hidden",
		});
		vi.advanceTimersByTime(30000);
		expect(state.pubads.refresh).not.toHaveBeenCalled();

		Object.defineProperty(document, "visibilityState", {
			configurable: true,
			value: "visible",
		});
		document.dispatchEvent(new Event("visibilitychange"));
		expect(state.pubads.refresh).not.toHaveBeenCalled();
		vi.advanceTimersByTime(30000);
		expect(state.pubads.refresh).toHaveBeenCalledTimes(1);
		expect(state.pubads.refresh).toHaveBeenCalledWith([ownSlot]);
	});

	it("should not arm any cycle on mount without a viewable impression, even in StrictMode", () => {
		vi.useFakeTimers();
		setupGpt();

		render(
			<React.StrictMode>
				<AdUnit
					id={"slot-id"}
					adPath={"/path"}
					sizes={[[300, 250]]}
					refresh={true}
				/>
			</React.StrictMode>,
		);

		vi.advanceTimersByTime(90000);
		expect(window.googletag.pubads().refresh).not.toHaveBeenCalled();
	});

	it("should redefine the slot when the id changes", () => {
		const state = setupGpt();

		const { rerender } = render(
			<AdUnit id={"slot-a"} adPath={"/path"} sizes={[[300, 250]]} />,
		);
		const firstSlot = state.slots[0];
		rerender(
			<AdUnit id={"slot-b"} adPath={"/path"} sizes={[[300, 250]]} />,
		);

		expect(window.googletag.destroySlots).toHaveBeenCalledWith([firstSlot]);
		expect(window.googletag.defineSlot).toHaveBeenCalledTimes(2);
		expect(window.googletag.display).toHaveBeenCalledWith("div-gpt-ad-slot-b");
		expect(state.slots).toHaveLength(1);
	});

	it("should restart the cycle with the new interval when refreshInterval changes", () => {
		vi.useFakeTimers();
		const state = setupGpt();

		const { rerender } = render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
				refreshInterval={30000}
			/>,
		);
		fireImpressionViewable(state, state.slots[0]);
		vi.advanceTimersByTime(10000);
		rerender(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
				refreshInterval={60000}
			/>,
		);

		vi.advanceTimersByTime(30000);
		expect(state.pubads.refresh).not.toHaveBeenCalled();
		vi.advanceTimersByTime(30000);
		expect(state.pubads.refresh).toHaveBeenCalledTimes(1);
	});

	it("should cancel the refresh timer and destroy its slot on unmount", () => {

		vi.useFakeTimers();
		const state = setupGpt();

		const { unmount } = render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
			/>,
		);
		const ownSlot = state.slots[0];
		fireImpressionViewable(state, ownSlot);
		unmount();

		vi.advanceTimersByTime(60000);
		expect(state.pubads.refresh).not.toHaveBeenCalled();
		expect(window.googletag.destroySlots).toHaveBeenCalledWith([ownSlot]);
		expect(state.pubads.removeEventListener).toHaveBeenCalledWith(
			"impressionViewable",
			expect.any(Function),
		);
	});

	it("should defer defineSlot and display until the container intersects", () => {
		const state = setupGpt();
		const observers = setupIntersectionObserver();

		render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				lazyLoad={true}
			/>,
		);

		expect(observers).toHaveLength(1);
		expect(observers[0].observe).toHaveBeenCalledWith(
			document.getElementById("div-gpt-ad-slot-id"),
		);
		expect(observers[0].options.rootMargin).toBe(LAZY_LOAD_ROOT_MARGIN);
		expect(window.googletag.defineSlot).not.toHaveBeenCalled();
		expect(window.googletag.display).not.toHaveBeenCalled();

		act(() => observers[0].trigger(true));

		expect(window.googletag.defineSlot).toHaveBeenCalledTimes(1);
		expect(window.googletag.display).toHaveBeenCalledTimes(1);
		expect(window.googletag.display).toHaveBeenCalledWith(
			"div-gpt-ad-slot-id",
		);
		expect(state.slots[0].setTargeting).toHaveBeenCalledWith("origine", [
			"logora",
		]);
	});

	it("should keep immediate display and avoid observing when lazyLoad is false", () => {
		setupGpt();
		const observers = setupIntersectionObserver();

		render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				lazyLoad={false}
			/>,
		);

		expect(observers).toHaveLength(0);
		expect(window.googletag.defineSlot).toHaveBeenCalledTimes(1);
		expect(window.googletag.display).toHaveBeenCalledTimes(1);
	});

	it("should define and display the slot once on intersection", () => {
		setupGpt();
		const observers = setupIntersectionObserver();

		render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				lazyLoad={true}
			/>,
		);

		act(() => {
			observers[0].trigger(true);
			observers[0].trigger(true);
		});

		expect(observers[0].disconnect).toHaveBeenCalledTimes(1);
		expect(window.googletag.defineSlot).toHaveBeenCalledTimes(1);
		expect(window.googletag.display).toHaveBeenCalledTimes(1);
	});

	it("should disconnect the observer on unmount before intersection", () => {
		setupGpt();
		const observers = setupIntersectionObserver();

		const { unmount } = render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				lazyLoad={true}
			/>,
		);

		unmount();

		expect(observers[0].disconnect).toHaveBeenCalledTimes(1);
		expect(window.googletag.defineSlot).not.toHaveBeenCalled();
		expect(window.googletag.destroySlots).not.toHaveBeenCalled();
	});

	it("should arm refresh only after the lazy slot is displayed", () => {
		vi.useFakeTimers();
		const state = setupGpt();
		const observers = setupIntersectionObserver();

		render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
				lazyLoad={true}
			/>,
		);

		expect(state.pubads.addEventListener).not.toHaveBeenCalled();
		vi.advanceTimersByTime(30000);
		expect(state.pubads.refresh).not.toHaveBeenCalled();

		act(() => observers[0].trigger(true));

		expect(state.pubads.addEventListener).toHaveBeenCalledTimes(1);
		expect(state.pubads.addEventListener).toHaveBeenCalledWith(
			"impressionViewable",
			expect.any(Function),
		);
		fireImpressionViewable(state, state.slots[0]);
		vi.advanceTimersByTime(29999);
		expect(state.pubads.refresh).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(state.pubads.refresh).toHaveBeenCalledTimes(1);
		expect(state.pubads.refresh).toHaveBeenCalledWith([state.slots[0]]);
	});

	it("should observe a rendered wrapper outside the didomi script when lazy loading", () => {
		const state = setupGpt();
		const observers = setupIntersectionObserver();

		const { container } = render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				enableDidomi={true}
				lazyLoad={true}
			/>,
		);

		const script = container.querySelector('script[type="didomi/html"]');
		const wrapper = container.firstChild;
		expect(observers).toHaveLength(1);
		expect(observers[0].observe).toHaveBeenCalledWith(wrapper);
		expect(wrapper.tagName).toBe("DIV");
		expect(script.contains(wrapper)).toBe(false);
		expect(window.googletag.defineSlot).not.toHaveBeenCalled();
		expect(window.googletag.display).not.toHaveBeenCalled();

		act(() => {
			observers[0].trigger(true);
			observers[0].trigger(true);
		});

		expect(observers[0].disconnect).toHaveBeenCalledTimes(1);
		expect(window.googletag.defineSlot).toHaveBeenCalledTimes(1);
		expect(window.googletag.display).toHaveBeenCalledTimes(1);
		expect(window.googletag.display).toHaveBeenCalledWith(
			"div-gpt-ad-slot-id",
		);
		expect(state.slots[0].setTargeting).toHaveBeenCalledWith("origine", [
			"logora",
		]);
	});

	it("should arm refresh only after switching from immediate to lazy loading", () => {
		vi.useFakeTimers();
		const state = setupGpt();
		const observers = setupIntersectionObserver();

		const { rerender } = render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
			/>,
		);
		const firstSlot = state.slots[0];
		fireImpressionViewable(state, firstSlot);
		expect(state.pubads.addEventListener).toHaveBeenCalledTimes(1);

		rerender(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				refresh={true}
				lazyLoad={true}
			/>,
		);

		expect(window.googletag.destroySlots).toHaveBeenCalledWith([firstSlot]);
		expect(observers).toHaveLength(1);
		expect(window.googletag.defineSlot).toHaveBeenCalledTimes(1);
		expect(state.pubads.removeEventListener).toHaveBeenCalledWith(
			"impressionViewable",
			expect.any(Function),
		);
		vi.advanceTimersByTime(30000);
		expect(state.pubads.refresh).not.toHaveBeenCalled();

		act(() => observers[0].trigger(true));

		expect(window.googletag.defineSlot).toHaveBeenCalledTimes(2);
		expect(window.googletag.display).toHaveBeenCalledTimes(2);
		expect(state.pubads.addEventListener).toHaveBeenCalledTimes(2);
		const secondSlot = state.slots[0];
		fireImpressionViewable(state, secondSlot);
		vi.advanceTimersByTime(30000);
		expect(state.pubads.refresh).toHaveBeenCalledTimes(1);
		expect(state.pubads.refresh).toHaveBeenCalledWith([secondSlot]);
	});

	it("should display immediately when IntersectionObserver is unavailable", () => {
		const state = setupGpt();

		render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				lazyLoad={true}
			/>,
		);

		expect(window.googletag.defineSlot).toHaveBeenCalledTimes(1);
		expect(window.googletag.display).toHaveBeenCalledTimes(1);
		expect(state.slots[0].setTargeting).toHaveBeenCalledWith("origine", [
			"logora",
		]);
	});

	it("should never touch global GPT settings or third-party slots when lazy loading", () => {
		const thirdPartySlot = createSlot("publisher-slot");
		const state = setupGpt([thirdPartySlot]);
		for (const method of [
			"enableSingleRequest",
			"disableInitialLoad",
			"collapseEmptyDivs",
			"enableLazyLoad",
		]) {
			state.pubads[method] = vi.fn();
		}
		const observers = setupIntersectionObserver();

		render(
			<AdUnit
				id={"slot-id"}
				adPath={"/path"}
				sizes={[[300, 250]]}
				lazyLoad={true}
			/>,
		);
		act(() => observers[0].trigger(true));

		for (const method of [
			"enableSingleRequest",
			"disableInitialLoad",
			"collapseEmptyDivs",
			"enableLazyLoad",
		]) {
			expect(state.pubads[method]).not.toHaveBeenCalled();
		}
		expect(window.googletag.destroySlots).not.toHaveBeenCalled();
		expect(thirdPartySlot.setTargeting).not.toHaveBeenCalled();
	});
});
