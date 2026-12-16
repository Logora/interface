import { faker } from "@faker-js/faker";
import { AuthContext } from "@logora/debate/auth/use_auth";
import { ConfigProvider } from "@logora/debate/data/config_provider";
import {
	DataProviderContext,
	dataProvider,
} from "@logora/debate/data/data_provider";
import { ModalProvider } from "@logora/debate/dialog/modal";
import { ToastProvider } from "@logora/debate/dialog/toast_provider";
import { ResponsiveProvider } from "@logora/debate/hooks/use_responsive";
import { IconProvider } from "@logora/debate/icons/icon_provider";
import * as regularIcons from "@logora/debate/icons/regular_icons";
import { InputProvider } from "@logora/debate/input/input_provider";
import { ListProvider } from "@logora/debate/list/list_provider";
import { VoteProvider } from "@logora/debate/vote/vote_provider";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { IntlProvider } from "react-intl";
import { MemoryRouter } from "react-router-dom";
import { ProposalBox } from "./ProposalBox";

vi.mock("@lexical/react/LexicalErrorBoundary", () => ({
	LexicalErrorBoundary: ({ children }) => children,
}));

// Mock data
const vote = {
	id: faker.number.int(),
	voteable_type: faker.lorem.word(),
	voteable_id: faker.number.int(),
	user_id: faker.number.int(),
};

const currentUser = {
	id: vote.user_id,
	full_name: faker.person.fullName(),
	image_url: faker.image.avatarGitHub(),
	points: faker.number.int(),
};

const generateProposal = (overrides) => ({
	id: faker.number.int(),
	title: faker.lorem.sentence(),
	content: faker.lorem.paragraph(),
	created_at: faker.date.recent().toISOString(),
	edited_at: null,
	total_upvotes: faker.number.int(100),
	total_downvotes: faker.number.int(50),
	language: "en",
	translation_entries: [],
	author: {
		id: faker.number.int(),
		image_url: faker.image.avatarGitHub(),
		full_name: faker.person.fullName(),
		hash_id: faker.lorem.slug(),
		slug: faker.lorem.slug(),
		points: faker.number.int(5000),
		last_activity: new Date(),
		description: faker.person.jobTitle(),
	},
	tag: {
		display_name: faker.lorem.word(),
		color: faker.color.rgb(),
	},
	...overrides,
});

const proposal = generateProposal();
const editedProposal = generateProposal({
	edited_at: faker.date.recent().toISOString(),
	is_edited: true,
});

const httpClient = {
	get: vi.fn(() =>
		Promise.resolve({ data: { success: true, data: [] }, headers: {} }),
	),
	post: vi.fn(() =>
		Promise.resolve({ data: { success: true, data: { resource: vote } } }),
	),
	delete: vi.fn(() => Promise.resolve({ data: { success: true, data: {} } })),
};

const data = dataProvider(httpClient, "https://mock.example.api");

const routes = {
	userShowLocation: {
		toUrl: ({ userSlug }) => `/espace-debat/user/${userSlug}`,
	},
};

const baseConfig = { translation: { enable: false } };

const Providers = ({ children, config = baseConfig, initialEntries = ["/"] }) => (
	<MemoryRouter initialEntries={initialEntries}>
		<ConfigProvider config={config} routes={{ ...routes }}>
			<DataProviderContext.Provider value={{ dataProvider: data }}>
				<AuthContext.Provider value={{ currentUser, isLoggedIn: true }}>
					<ResponsiveProvider>
						<IntlProvider locale="en">
							<ModalProvider>
								<ListProvider>
									<ToastProvider>
										<VoteProvider>
											<InputProvider>
												<IconProvider library={regularIcons}>
													{children}
												</IconProvider>
											</InputProvider>
										</VoteProvider>
									</ToastProvider>
								</ListProvider>
							</ModalProvider>
						</IntlProvider>
					</ResponsiveProvider>
				</AuthContext.Provider>
			</DataProviderContext.Provider>
		</ConfigProvider>
	</MemoryRouter>
);

const renderProposal = (props, config, initialEntries) =>
	render(
		<Providers config={config} initialEntries={initialEntries}>
			<ProposalBox {...props} />
		</Providers>,
	);

describe("ProposalBox", () => {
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

	it("should render ProposalBox correctly", () => {
		const { getByText } = renderProposal({ proposal, disabled: false });

		expect(getByText(proposal.title)).toBeInTheDocument();
		expect(getByText(proposal.author.full_name)).toBeInTheDocument();
		expect(getByText(proposal.tag.display_name)).toBeInTheDocument();
	});

	it("should show edited status when proposal was edited", () => {
		const { getByText } = renderProposal({ proposal: editedProposal });
		expect(getByText("Updated proposal")).toBeInTheDocument();
	});

	it("should show moderation feedback when a rejected proposal is displayed and feedback is enabled", () => {
		const rejectedProposal = generateProposal({
			status: "rejected",
			moderation_entry: { moderation_reason: "off_topic" },
		});
		renderProposal(
			{ proposal: rejectedProposal },
			{ ...baseConfig, moderation: { showFeedback: true } },
		);

		expect(
			screen.getByText(/Content rejected by moderation/),
		).toBeInTheDocument();
	});

	it("should not show moderation feedback when config disables it", () => {
		const rejectedProposal = generateProposal({
			status: "rejected",
			moderation_entry: { moderation_reason: "off_topic" },
		});
		renderProposal({ proposal: rejectedProposal });

		expect(
			screen.queryByText(/Content rejected by moderation/),
		).not.toBeInTheDocument();
	});

	it("should disable voting when current user is author", () => {
		const authorProposal = generateProposal({ author: currentUser });
		renderProposal({ proposal: authorProposal });

		const upvoteButton = screen.getByTestId("upvote-button");
		const downvoteButton = screen.getByTestId("downvote-button");

		expect(upvoteButton).toHaveClass("disabled");
		expect(downvoteButton).toHaveClass("disabled");
	});

	it("should not offer to reply by default", () => {
		renderProposal({ proposal });

		expect(screen.queryByTestId("action-reply-button")).not.toBeInTheDocument();
	});

	it("should offer to reply when enableReplies is set", () => {
		renderProposal({ proposal, enableReplies: true });

		expect(screen.getByTestId("action-reply-button")).toBeInTheDocument();
	});

	it("should open the reply form when the reply action is clicked", async () => {
		renderProposal({ proposal, enableReplies: true });

		await userEvent.click(screen.getByTestId("action-reply-button"));

		expect(await screen.findByTestId("argument-input")).toBeInTheDocument();
	});

	it("should show the number of replies under the proposal", () => {
		const repliedProposal = generateProposal({
			number_replies: 2,
			replies_authors: [
				{
					image_url: faker.image.avatarGitHub(),
					full_name: faker.person.fullName(),
					role: "contributor",
				},
			],
		});
		renderProposal({ proposal: repliedProposal, enableReplies: true });

		expect(screen.getByText(/View answers/)).toBeInTheDocument();
	});

	it("should open the replies down to a reply targeted by a link", async () => {
		const repliedProposal = generateProposal({ number_replies: 1 });
		const targetedReply = {
			id: faker.number.int(),
			content: "The targeted reply",
			author: proposal.author,
			group_id: repliedProposal.id,
			group_type: "Proposal",
			is_reply: false,
			created_at: new Date(),
			upvotes: 0,
			total_upvotes: 0,
			number_replies: 0,
			replies_authors: [],
			translation_entries: [],
			sources: [],
		};
		renderProposal({
			proposal: repliedProposal,
			enableReplies: true,
			repliesThread: [targetedReply],
		});

		expect(await screen.findByText("The targeted reply")).toBeInTheDocument();
		expect(screen.getByText(/Hide answers/)).toBeInTheDocument();
	});

	it("should unfold and highlight a nested reply targeted by a link", async () => {
		const repliedProposal = generateProposal({ number_replies: 1 });
		const parentReply = {
			id: faker.number.int(),
			content: "The first-level reply",
			author: proposal.author,
			group_id: repliedProposal.id,
			group_type: "Proposal",
			is_reply: false,
			created_at: new Date(),
			upvotes: 0,
			total_upvotes: 0,
			total_downvotes: 0,
			number_replies: 1,
			replies_authors: [],
			translation_entries: [],
			sources: [],
		};
		const nestedReply = {
			id: faker.number.int(),
			content: "The nested targeted reply",
			author: proposal.author,
			group_id: repliedProposal.id,
			group_type: "Proposal",
			is_reply: true,
			reply_to_id: parentReply.id,
			created_at: new Date(),
			upvotes: 0,
			total_upvotes: 0,
			total_downvotes: 0,
			number_replies: 0,
			replies_authors: [],
			translation_entries: [],
			sources: [],
		};
		const scrollIntoView = vi.fn();
		Element.prototype.scrollIntoView = scrollIntoView;
		try {
			renderProposal(
				{
					proposal: repliedProposal,
					enableReplies: true,
					repliesThread: [nestedReply, parentReply],
				},
				baseConfig,
				[`/consultation/consultation-slug#argument_${nestedReply.id}`],
			);

			expect(
				await screen.findByText("The nested targeted reply"),
			).toBeInTheDocument();
			expect(screen.getByText("The first-level reply")).toBeInTheDocument();
			const nestedElement = document.getElementById(
				`argument_${nestedReply.id}`,
			);
			expect(nestedElement).toBeInTheDocument();
			await waitFor(() => expect(nestedElement).toHaveClass("flash"));
			expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth" });
			expect(scrollIntoView.mock.contexts).toEqual([nestedElement]);
		} finally {
			delete Element.prototype.scrollIntoView;
		}
	});

	it("should start a second reply with an empty field", async () => {
		const storageKey = `TextEditor:content_Argument${proposal.id}`;
		const draft = {
			root: {
				children: [
					{
						children: [
							{
								detail: 0,
								format: 0,
								mode: "normal",
								style: "",
								text: "First reply here",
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
		window.localStorage.setItem(
			storageKey,
			JSON.stringify({ editorState: JSON.stringify(draft) }),
		);
		httpClient.post.mockResolvedValueOnce({
			data: {
				success: true,
				data: {
					resource: {
						id: faker.number.int(),
						content: "First reply here",
						author: currentUser,
						group_id: proposal.id,
						group_type: "Proposal",
						is_reply: false,
						created_at: new Date().toISOString(),
						upvotes: 0,
						total_upvotes: 0,
						total_downvotes: 0,
						number_replies: 0,
						replies_authors: [],
						translation_entries: [],
						sources: [],
					},
				},
			},
		});
		renderProposal({ proposal, enableReplies: true });

		await userEvent.click(screen.getByTestId("action-reply-button"));
		expect(await screen.findByText("First reply here")).toBeInTheDocument();

		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});
		await waitFor(() =>
			expect(screen.queryByTestId("argument-input")).not.toBeInTheDocument(),
		);

		await userEvent.click(screen.getAllByTestId("action-reply-button")[0]);
		expect(await screen.findByTestId("argument-input")).not.toHaveTextContent(
			"First reply here",
		);
		expect(window.localStorage.getItem(storageKey)).toBeNull();
		window.localStorage.removeItem(storageKey);
	});

	it("should keep its replies closed when the targeted reply belongs to another proposal", () => {
		const repliedProposal = generateProposal({ number_replies: 1 });
		renderProposal({
			proposal: repliedProposal,
			enableReplies: true,
			repliesThread: [
				{
					id: 1,
					group_id: repliedProposal.id + 1,
					group_type: "Proposal",
					is_reply: false,
				},
			],
		});

		expect(screen.getByText(/View answers/)).toBeInTheDocument();
	});
});
