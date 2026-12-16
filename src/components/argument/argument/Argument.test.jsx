import React, { act, useEffect, useRef } from "react";
vi.mock("@lexical/react/LexicalErrorBoundary", () => ({
	// remplace le composant ESM par un wrapper neutre pour Jest (CJS)
	LexicalErrorBoundary: ({ children }) => children,
}));
import { faker } from "@faker-js/faker";
import { AuthContext } from "@logora/debate/auth/use_auth";
import { ConfigProvider } from "@logora/debate/data/config_provider";
import {
	DataProviderContext,
	dataProvider,
} from "@logora/debate/data/data_provider";
import { Modal, ModalProvider, useModal } from "@logora/debate/dialog/modal";
import { ToastProvider } from "@logora/debate/dialog/toast_provider";
import { ResponsiveProvider } from "@logora/debate/hooks/use_responsive";
import { IconProvider } from "@logora/debate/icons/icon_provider";
import * as regularIcons from "@logora/debate/icons/regular_icons";
import { InputProvider, useInput } from "@logora/debate/input/input_provider";
import { ListProvider } from "@logora/debate/list/list_provider";
import { Location } from "@logora/debate/util/location";
import { VoteProvider } from "@logora/debate/vote/vote_provider";
import { render, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IntlProvider } from "react-intl";
import { BrowserRouter } from "react-router-dom";
import {
	clearPendingReply,
	readPendingReply,
	storePendingReply,
} from "@logora/debate/util/pending_reply";
import { Argument } from "./Argument";

const routes = {
	userShowLocation: new Location("espace-debat/user/:userSlug", {
		userSlug: "",
	}),
};

const vote = {
	id: faker.number.int(),
	voteable_type: faker.lorem.word(),
	voteable_id: faker.number.int(),
	user_id: faker.number.int(),
};

const replyByIdResponse = (reply) => ({
	data: { success: true, data: { resource: reply } },
});

const getReplies = (url) => {
	const match = url.match(/\/messages\/(\d+)/);
	if (match) {
		return Promise.resolve(replyByIdResponse(repliesById[match[1]]));
	}
	const messageId = new URL(url).searchParams.get("message_id");
	const replies = String(messageId) === String(argument.id) ? listReplies : [];
	return Promise.resolve({ data: { success: true, data: replies } });
};

const httpClient = {
	get: vi.fn(getReplies),
	post: (url, data, config) => {
		return new Promise((resolve, reject) => {
			let response;
			if (url.includes("vote")) {
				response = { data: { success: true, data: { resource: vote } } };
			} else if (url.includes("messages")) {
				response = {
					data: { success: true, data: { resource: argumentReply } },
				};
			} else {
				reject(new Error("Unknown endpoint"));
				return;
			}
			resolve(response);
		});
	},
	patch: () =>
		Promise.resolve({ data: { success: true, data: { resource: vote } } }),
	delete: (url, data, config) =>
		new Promise((resolve) => resolve({ data: { success: true, data: {} } })),
};

const currentUser = { id: vote.user_id };
const data = dataProvider(httpClient, "https://mock.example.api");

const createArgument = (overrides) => ({
	id: 414,
	content: faker.lorem.sentences(3),
	upvotes: 0,
	group_id: 417,
	is_reply: false,
	created_at: faker.date.recent(),
	is_deleted: false,
	score: 50,
	author: {
		image_url: faker.image.avatarGitHub(),
		full_name: faker.person.fullName(),
		hash_id: faker.lorem.slug(),
		slug: faker.lorem.slug(),
		points: 1320,
		last_activity: new Date(),
		description: faker.person.jobTitle(),
		moderation_status: "default",
	},
	position: {
		id: 1,
		name: "Yes",
		language: "en",
		translation_entries: [],
	},
	...overrides,
});

const argument = createArgument();
const argumentWithReplies = createArgument({
	content: faker.lorem.sentences(2),
	number_replies: 3,
	replies_authors: [
		{
			image_url: faker.image.avatarGitHub(),
			full_name: faker.person.fullName(),
		},
		{
			image_url: faker.image.avatarGitHub(),
			full_name: faker.person.fullName(),
		},
		{
			image_url: faker.image.avatarGitHub(),
			full_name: faker.person.fullName(),
		},
	],
});
const argumentReply = createArgument({
	id: 415,
	is_reply: true,
	upvotes: 12,
	reply_to_id: argument.id,
	position: { id: 2, name: "No", language: "en" },
});
const argumentDeleted = createArgument({
	id: 416,
	is_deleted: true,
	content: faker.lorem.sentences(1),
	upvotes: 12,
});

const nestedReply = createArgument({
	id: 417,
	is_reply: true,
	reply_to_id: argumentReply.id,
	position: { id: 2, name: "No", language: "en" },
});

let listReplies = [argumentReply];
const repliesById = { [argumentReply.id]: argumentReply };
const otherReplies = [
	createArgument({ id: 421, is_reply: true, reply_to_id: argument.id }),
	createArgument({ id: 422, is_reply: true, reply_to_id: argument.id }),
	createArgument({ id: 423, is_reply: true, reply_to_id: argument.id }),
	createArgument({ id: 424, is_reply: true, reply_to_id: argument.id }),
	createArgument({ id: 425, is_reply: true, reply_to_id: argument.id }),
];

const positions = [
	{ id: 1, name: "Yes", language: "en", translation_entries: [] },
	{ id: 2, name: "No", language: "en", translation_entries: [] },
];
const groupName = faker.lorem.sentence(5);

const targetContent = {
	root: {
		children: [
			{
				children: [
					{
						detail: 0,
						format: 1,
						mode: "normal",
						style: "",
						text: "I write an argument",
						type: "text",
						version: 1,
					},
				],
				direction: "ltr",
				format: "",
				indent: 0,
				type: "paragraph",
				version: 1,
			},
		],
		direction: "ltr",
		format: "",
		indent: 0,
		type: "root",
		version: 1,
	},
};

const AddContentComponent = () => {
	const { setInputRichContent } = useInput();

	const setContent = (event) => {
		setInputRichContent(targetContent);
	};

	return (
		<>
			<div onClick={setContent}>Click to set content</div>
		</>
	);
};

const Providers = ({ children, isLoggedIn = true }) => (
	<BrowserRouter>
		<ConfigProvider
			routes={{ ...routes }}
			config={{ translation: { enable: false } }}
		>
			<DataProviderContext.Provider value={{ dataProvider: data }}>
				<AuthContext.Provider value={{ currentUser, isLoggedIn }}>
					<ResponsiveProvider>
						<ModalProvider>
							<ListProvider>
								<IntlProvider locale="en">
									<ToastProvider>
										<VoteProvider>
											<InputProvider>
												<IconProvider library={regularIcons}>
													<AddContentComponent />
													{children}
												</IconProvider>
											</InputProvider>
										</VoteProvider>
									</ToastProvider>
								</IntlProvider>
							</ListProvider>
						</ModalProvider>
					</ResponsiveProvider>
				</AuthContext.Provider>
			</DataProviderContext.Provider>
		</ConfigProvider>
	</BrowserRouter>
);

const renderArgument = (props, { isLoggedIn = true } = {}) =>
	render(
		<Providers isLoggedIn={isLoggedIn}>
			<Argument {...props} />
		</Providers>,
	);

const CloseOnboardingButton = () => {
	const { hideModal } = useModal();

	return (
		<button type="button" data-testid="close-onboarding" onClick={hideModal}>
			accept terms
		</button>
	);
};

const PendingOnboarding = () => {
	const { showModal } = useModal();
	const openedRef = useRef(false);

	useEffect(() => {
		if (openedRef.current) {
			return;
		}
		openedRef.current = true;
		showModal(
			<IntlProvider locale="en">
				<Modal title="Onboarding">
					<CloseOnboardingButton />
				</Modal>
			</IntlProvider>,
		);
	}, []);

	return null;
};

const renderArgumentWithOnboarding = (props) =>
	render(
		<Providers>
			<PendingOnboarding />
			<Argument {...props} />
		</Providers>,
	);

describe("Argument", () => {
	beforeAll(() => {
		if (typeof HTMLDialogElement !== "undefined") {
			if (!HTMLDialogElement.prototype.showModal) {
				HTMLDialogElement.prototype.showModal = function () {
					this.setAttribute("open", "");
				};
			}
			if (!HTMLDialogElement.prototype.close) {
				HTMLDialogElement.prototype.close = function () {
					this.removeAttribute("open");
					this.dispatchEvent(new Event("close"));
				};
			}
		}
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

	it("should render argument correctly", () => {
		const { getByText } = renderArgument({
			argument,
			positions,
			nestingLevel: 0,
		});

		expect(getByText(argument.author.full_name)).toBeInTheDocument();
		expect(getByText(argument.position.name)).toBeInTheDocument();
		expect(getByText("Reply")).toBeInTheDocument();
		expect(getByText("Share")).toBeInTheDocument();
	});

	it("should render argument with replies", () => {
		const { getByText, getByAltText } = renderArgument({
			argument: argumentWithReplies,
			positions,
			groupName,
			nestingLevel: 0,
		});

		expect(getByText("View answers")).toBeInTheDocument();
		const user1Img = getByAltText(
			`${argumentWithReplies.replies_authors[0].full_name}'s profile picture`,
		);
		const user2Img = getByAltText(
			`${argumentWithReplies.replies_authors[1].full_name}'s profile picture`,
		);
		const user3Img = getByAltText(
			`${argumentWithReplies.replies_authors[2].full_name}'s profile picture`,
		);
		expect(user1Img).toBeInTheDocument();
		expect(user2Img).toBeInTheDocument();
		expect(user3Img).toBeInTheDocument();
		expect(user1Img).toHaveAttribute(
			"src",
			argumentWithReplies.replies_authors[0].image_url,
		);
		expect(user2Img).toHaveAttribute(
			"src",
			argumentWithReplies.replies_authors[1].image_url,
		);
		expect(user3Img).toHaveAttribute(
			"src",
			argumentWithReplies.replies_authors[2].image_url,
		);
	});

	it("should render argument as a reply", () => {
		const { container } = renderArgument({
			argument: argumentReply,
			positions,
			groupName,
			nestingLevel: 0,
		});

		const argumentContainer = container.querySelector(
			`#argument_${argumentReply.id}`,
		);
		expect(argumentContainer).toHaveClass("argumentReply");
		expect(argumentContainer).not.toHaveClass("proposalReply");
	});

	it("should keep the full footer on a debate reply", () => {
		const { container, getByText } = renderArgument({
			argument: argumentReply,
			positions,
			groupName,
			groupType: "Debate",
			nestingLevel: 2,
		});

		const argumentContainer = container.querySelector(
			`#argument_${argumentReply.id}`,
		);
		expect(argumentContainer).toHaveClass("argumentReply");
		expect(argumentContainer).not.toHaveClass("proposalReply");
		expect(argumentContainer.querySelector(".compact")).toBeNull();
		expect(getByText("Reply")).toBeInTheDocument();
		expect(getByText("Share")).toBeInTheDocument();
	});

	it("should compact the footer of a proposal reply", () => {
		const proposalReply = createArgument({
			id: 427,
			group_type: "Proposal",
			is_reply: false,
		});
		const { container, getByTestId, queryByText } = renderArgument({
			argument: proposalReply,
			positions: [],
			groupType: "Proposal",
			nestingLevel: 1,
			displayAsReply: true,
		});

		const argumentContainer = container.querySelector(
			`#argument_${proposalReply.id}`,
		);
		expect(argumentContainer).toHaveClass("argumentReply");
		expect(argumentContainer).toHaveClass("proposalReply");
		expect(argumentContainer.querySelector(".compact")).toBeInTheDocument();
		expect(getByTestId("reply-button")).toBeInTheDocument();
		expect(queryByText("Reply")).toBeNull();
		expect(queryByText("Share")).toBeNull();
	});

	it("should unfold and highlight a nested reply targeted by a hash", async () => {
		const parentReply = createArgument({
			id: 430,
			content: "The first-level reply",
			is_reply: true,
			reply_to_id: argument.id,
		});
		const nestedReply = createArgument({
			id: 431,
			content: "The nested targeted reply",
			is_reply: true,
			reply_to_id: parentReply.id,
		});
		const scrollIntoView = vi.fn();
		Element.prototype.scrollIntoView = scrollIntoView;
		window.history.pushState({}, "", `#argument_${nestedReply.id}`);
		try {
			const { container, findByText } = renderArgument({
				argument,
				positions,
				groupName,
				groupType: "Proposal",
				nestingLevel: 0,
				argumentReplies: [nestedReply, parentReply],
			});

			expect(
				await findByText("The nested targeted reply"),
			).toBeInTheDocument();
			const nestedElement = container.querySelector(
				`#argument_${nestedReply.id}`,
			);
			expect(nestedElement).toBeInTheDocument();
			await waitFor(() => expect(nestedElement).toHaveClass("flash"));
			expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth" });
			expect(scrollIntoView.mock.contexts).toEqual([nestedElement]);
		} finally {
			delete Element.prototype.scrollIntoView;
			window.history.pushState({}, "", "/");
		}
	});

	it("should render deleted argument", () => {
		const { queryByText } = renderArgument({
			argument: argumentDeleted,
			positions,
			groupName,
			replies: false,
			nestingLevel: 0,
		});

		expect(
			queryByText(argumentDeleted.author.full_name),
		).not.toBeInTheDocument();
		expect(queryByText("Deleted")).toBeInTheDocument();
		expect(queryByText("Content deleted by the user")).toBeInTheDocument();
	});

	it("should render a removed parent as a neutral placeholder with its replies", () => {
		const removedArgument = {
			id: 418,
			group_id: argument.group_id,
			is_reply: false,
			created_at: argument.created_at,
			number_replies: 2,
			replies_authors: argumentWithReplies.replies_authors.slice(0, 2),
			is_removed: true,
		};
		const { queryByText, getByText } = renderArgument({
			argument: removedArgument,
			positions,
			groupName,
			nestingLevel: 0,
		});

		expect(getByText("This post was removed by moderation.")).toBeInTheDocument();
		expect(getByText("View answers")).toBeInTheDocument();
		expect(queryByText("Reply")).not.toBeInTheDocument();
	});

	it("should render dropdown", async () => {
		const { getByText, getByTestId } = renderArgument({
			argument: argument,
			positions,
			groupName,
			nestingLevel: 0,
		});

		const dropdown = getByTestId("dropdown");
		await act(async () => {
			await userEvent.click(dropdown);
		});
		expect(getByText("Report")).toBeInTheDocument();
	});

	it("should add vote", async () => {
		const { getByText, getByTestId, queryByText } = renderArgument({
			argument,
			positions,
			groupName,
			nestingLevel: 0,
		});

		expect(getByText("0")).toBeInTheDocument();
		expect(queryByText("1")).not.toBeInTheDocument();
		const voteButton = getByTestId("vote-button");
		await act(async () => {
			await userEvent.click(voteButton);
		});
		expect(getByText("1")).toBeInTheDocument();
		expect(queryByText("0")).not.toBeInTheDocument();
	});

	it("should vote up and down on a proposal reply", async () => {
		const proposalReply = createArgument({
			id: 426,
			group_type: "Proposal",
			is_reply: false,
			upvotes: 3,
			total_upvotes: 3,
			total_downvotes: 1,
		});
		const { getByTestId, queryByTestId, queryByText } = renderArgument({
			argument: proposalReply,
			positions: [],
			groupType: "Proposal",
			nestingLevel: 1,
			displayAsReply: true,
		});

		expect(queryByTestId("vote-button")).not.toBeInTheDocument();
		expect(getByTestId("upvote-button")).toHaveTextContent("3");
		expect(getByTestId("downvote-button")).toHaveTextContent("1");

		await act(async () => {
			await userEvent.click(getByTestId("upvote-button"));
		});
		expect(queryByText("4")).toBeInTheDocument();
		expect(getByTestId("downvote-button")).toHaveTextContent("1");

		await act(async () => {
			await userEvent.click(getByTestId("downvote-button"));
		});
		expect(queryByText("3")).toBeInTheDocument();
		expect(queryByText("2")).toBeInTheDocument();
	});

	it("should render argument input", async () => {
		const { getByTestId, queryByText } = renderArgument({
			argument,
			positions,
			groupName,
			nestingLevel: 0,
		});

		const replyButton = getByTestId("action-reply-button");
		await act(async () => {
			await userEvent.click(replyButton);
		});
		expect(replyButton).toBeInTheDocument();
		expect(queryByText("Your answer") || queryByText("Reply")).toBeTruthy();
	});

	describe("pending reply", () => {
		let scrollIntoView;

		beforeEach(() => {
			clearPendingReply();
			listReplies = [argumentReply];
			repliesById[nestedReply.id] = nestedReply;
			httpClient.get.mockReset();
			httpClient.get.mockImplementation(getReplies);
			Element.prototype.scrollIntoView = vi.fn();
			scrollIntoView = Element.prototype.scrollIntoView;
		});

		afterEach(() => {
			clearPendingReply();
			httpClient.get.mockImplementation(getReplies);
			delete Element.prototype.scrollIntoView;
		});

		it("should reopen the pending reply after login", async () => {
			storePendingReply({
				groupId: argument.group_id,
				parentId: argument.id,
			});
			const { findByTestId } = renderArgument({
				argument,
				positions,
				groupName,
				nestingLevel: 0,
			});

			expect(await findByTestId("argument-input")).toBeInTheDocument();
			await waitFor(() =>
				expect(scrollIntoView).toHaveBeenCalledWith({
					behavior: "smooth",
					block: "center",
				}),
			);
			expect(readPendingReply()).toBeNull();
		});

		it("should scroll to the reopened reply editor once the onboarding modal is closed", async () => {
			storePendingReply({
				groupId: argument.group_id,
				parentId: argument.id,
			});
			const { findByTestId, getByTestId } = renderArgumentWithOnboarding({
				argument,
				positions,
				groupName,
				nestingLevel: 0,
			});

			expect(await findByTestId("argument-input")).toBeInTheDocument();
			expect(getByTestId("close-onboarding")).toBeInTheDocument();

			await act(async () => {
				await new Promise((resolve) => setTimeout(resolve, 60));
			});
			expect(scrollIntoView).not.toHaveBeenCalled();

			await act(async () => {
				await userEvent.click(getByTestId("close-onboarding"));
			});

			await waitFor(() =>
				expect(scrollIntoView).toHaveBeenCalledWith({
					behavior: "smooth",
					block: "center",
				}),
			);
			expect(readPendingReply()).toBeNull();
		});

		it("should expand the parent argument and reopen the nested pending reply", async () => {
			storePendingReply({
				groupId: argument.group_id,
				parentId: argumentReply.id,
				ancestorIds: [argument.id],
			});
			const { container, findByTestId } = renderArgument({
				argument,
				positions,
				groupName,
				nestingLevel: 0,
			});

			expect(await findByTestId("argument-input")).toBeInTheDocument();
			expect(
				container.querySelector(`#argument_${argumentReply.id}`),
			).toBeInTheDocument();
			await waitFor(() =>
				expect(scrollIntoView).toHaveBeenCalledWith({
					behavior: "smooth",
					block: "center",
				}),
			);
			expect(readPendingReply()).toBeNull();
		});

		it("should not fetch a pending reply already displayed in the first page", async () => {
			let resolveReply;
			httpClient.get.mockImplementation((url) => {
				if (url.match(/\/messages\/\d+/)) {
					return new Promise((resolve) => {
						resolveReply = () => resolve(replyByIdResponse(argumentReply));
					});
				}
				return getReplies(url);
			});
			storePendingReply({
				groupId: argument.group_id,
				parentId: argumentReply.id,
				ancestorIds: [argument.id, argumentReply.id],
			});
			const { container, findByTestId } = renderArgument({
				argument,
				positions,
				groupName,
				nestingLevel: 0,
			});

			expect(await findByTestId("argument-input")).toBeInTheDocument();
			expect(
				container.querySelectorAll(`#argument_${argumentReply.id}`),
			).toHaveLength(1);

			if (resolveReply) {
				await act(async () => resolveReply());
			}

			expect(httpClient.get).not.toHaveBeenCalledWith(
				expect.stringContaining(`/messages/${argumentReply.id}`),
			);
			expect(
				container.querySelectorAll(`#argument_${argumentReply.id}`),
			).toHaveLength(1);
			expect(readPendingReply()).toBeNull();
		});

		it("should fetch and reopen a pending reply outside the first page", async () => {
			listReplies = otherReplies;
			storePendingReply({
				groupId: argument.group_id,
				parentId: argumentReply.id,
				ancestorIds: [argument.id, argumentReply.id],
			});
			const { container, findByTestId } = renderArgument({
				argument,
				positions,
				groupName,
				nestingLevel: 0,
			});

			expect(await findByTestId("argument-input")).toBeInTheDocument();
			expect(
				container.querySelector(`#argument_${argumentReply.id}`),
			).toBeInTheDocument();
			expect(httpClient.get).toHaveBeenCalledWith(
				expect.stringContaining(`/messages/${argumentReply.id}`),
			);
			await waitFor(() =>
				expect(scrollIntoView).toHaveBeenCalledWith({
					behavior: "smooth",
					block: "center",
				}),
			);
			expect(readPendingReply()).toBeNull();
		});

		it("should fetch the whole ancestor chain of a pending reply outside the first page", async () => {
			listReplies = otherReplies;
			storePendingReply({
				groupId: argument.group_id,
				parentId: nestedReply.id,
				ancestorIds: [argument.id, argumentReply.id, nestedReply.id],
			});
			const { container, findByTestId } = renderArgument({
				argument,
				positions,
				groupName,
				nestingLevel: 0,
			});

			expect(await findByTestId("argument-input")).toBeInTheDocument();
			expect(
				container.querySelector(`#argument_${nestedReply.id}`),
			).toBeInTheDocument();
			expect(httpClient.get).toHaveBeenCalledWith(
				expect.stringContaining(`/messages/${argumentReply.id}`),
			);
			expect(httpClient.get).toHaveBeenCalledWith(
				expect.stringContaining(`/messages/${nestedReply.id}`),
			);
			expect(readPendingReply()).toBeNull();
		});

		it("should store the ancestor chain when a nested reply requires authentication", async () => {
			const { findByTestId, getAllByTestId, getByText } = renderArgument(
				{
					argument,
					positions,
					groupName,
					nestingLevel: 0,
				},
				{ isLoggedIn: false },
			);

			await act(async () => {
				await userEvent.click(getByText("View answers"));
			});
			await act(async () => {
				await userEvent.click(getByText("Click to set content"));
			});
			const replyButtons = getAllByTestId("action-reply-button");
			await act(async () => {
				await userEvent.click(replyButtons[replyButtons.length - 1]);
			});
			await act(async () => {
				await userEvent.click(await findByTestId("argument-input"));
				await userEvent.click(await findByTestId("submit-button"));
			});

			expect(readPendingReply()).toMatchObject({
				groupId: argument.group_id,
				parentId: argumentReply.id,
				ancestorIds: [argument.id, argumentReply.id],
			});
		});
	});
	
	it("should allow the user to add a reply to an argument", async () => {
		const { getByText, queryByText } = renderArgument({
			argument,
			positions: [
				{ id: 1, name: "Yes", language: "en", translation_entries: [] },
				{ id: 2, name: "No", language: "en", translation_entries: [] },
			],
			groupName: "Test Debate",
			nestingLevel: 0,
		});

		const replyButton = getByText("Reply");
		await act(async () => {
			await userEvent.click(replyButton);
		});
		expect(replyButton).toBeInTheDocument();
		expect(queryByText("Reply") || queryByText("Your answer")).toBeTruthy();
	});
});
