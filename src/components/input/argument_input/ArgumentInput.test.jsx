import { faker } from "@faker-js/faker";
import { AuthContext } from "@logora/debate/auth/use_auth";
import { ConfigProvider } from "@logora/debate/data/config_provider";
import {
	DataProviderContext,
	dataProvider,
} from "@logora/debate/data/data_provider";
import { ModalProvider } from "@logora/debate/dialog/modal";
import { ToastProvider } from "@logora/debate/dialog/toast_provider";
import { IconProvider } from "@logora/debate/icons/icon_provider";
import * as regularIcons from "@logora/debate/icons/regular_icons";
import { InputProvider, useInput } from "@logora/debate/input/input_provider";
import { ListProvider } from "@logora/debate/list/list_provider";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IntlProvider } from "react-intl";
import { BrowserRouter } from "react-router-dom";
import {
	clearPendingReply,
	readPendingReply,
} from "@logora/debate/util/pending_reply";
import { ModuleContext } from "@logora/debate/hooks/use_auth_required";
import { ArgumentInput } from "./ArgumentInput";

vi.mock("@lexical/react/LexicalErrorBoundary", () => ({
	LexicalErrorBoundary: ({ children }) => children,
}));

const httpClient = {
	get: () => null,
	post: (url, data, config) => {
		return new Promise((resolve, reject) => {
			resolve({ data: { success: true, data: { resource: argument } } });
		});
	},
	patch: () => null,
	delete: (url, data, config) => {
		return new Promise((resolve, reject) => {
			resolve({ data: { success: true, data: {} } });
		});
	},
};

const data = dataProvider(httpClient, "https://mock.example.api");

const [debateName, firstPositionName, secondPositionName] =
	faker.helpers.uniqueArray(faker.lorem.word, 3);

const debate = {
	id: faker.number.int(),
	name: debateName,
	positions: [
		{
			id: faker.number.int(),
			name: firstPositionName,
		},
		{
			id: faker.number.int(),
			name: secondPositionName,
		},
	],
};

const argument = {
	id: faker.number.int(),
	position: {
		id: debate.positions[0].id,
	},
};

const currentUser = {
	id: faker.number.int(),
	full_name: faker.person.fullName(),
	image_url: faker.image.avatarGitHub(),
	points: faker.number.int(),
};

const callback = vi.fn();

describe("ArgumentInput", () => {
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
		const proto = globalThis.HTMLDialogElement?.prototype;
		if (proto && !proto.showModal) {
			Object.defineProperty(proto, "showModal", {
				configurable: true,
				value: function () {
					this.setAttribute("open", "");
				},
			});
		}
		if (proto && !proto.close) {
			Object.defineProperty(proto, "close", {
				configurable: true,
				value: function () {
					this.removeAttribute("open");
					this.dispatchEvent(new Event("close"));
				},
			});
		}
	});

	it("should render correctly", () => {
		const { queryByText } = render(
			<BrowserRouter>
				<ConfigProvider>
					<IconProvider library={regularIcons}>
						<IntlProvider locale="en">
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<AuthContext.Provider
									value={{ currentUser: currentUser, isLoggedIn: true }}
								>
									<ToastProvider>
										<ModalProvider>
											<ListProvider>
												<InputProvider>
													<ArgumentInput
														onSubmit={callback}
														groupId={debate.id}
														groupName={debate.name}
														positions={debate.positions}
														disabledPositions={[]}
														listId={"argumentList"}
														positionId={debate.positions[0].id}
														hideSourceAction={false}
														avatarSize={48}
														placeholder={"Add an argument..."}
													/>
												</InputProvider>
											</ListProvider>
										</ModalProvider>
									</ToastProvider>
								</AuthContext.Provider>
							</DataProviderContext.Provider>
						</IntlProvider>
					</IconProvider>
				</ConfigProvider>
			</BrowserRouter>,
		);

		expect(queryByText(debate.positions[0].name)).toBeInTheDocument();
		expect(queryByText(debate.positions[1].name)).toBeInTheDocument();
		expect(queryByText(currentUser.full_name)).toBeInTheDocument();
		expect(queryByText("Add an argument...")).toBeInTheDocument();
		expect(queryByText("Your position")).toBeInTheDocument();
	});

	it("should render correctly if is reply", () => {
		const { queryByText } = render(
			<BrowserRouter>
				<ConfigProvider>
					<IconProvider library={regularIcons}>
						<IntlProvider locale="en">
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<AuthContext.Provider
									value={{ currentUser: currentUser, isLoggedIn: true }}
								>
									<ToastProvider>
										<ModalProvider>
											<ListProvider>
												<InputProvider>
													<ArgumentInput
														onSubmit={callback}
														groupId={debate.id}
														groupName={debate.name}
														positions={debate.positions}
														disabledPositions={[]}
														listId={"argumentList"}
														positionId={debate.positions[0].id}
														hideSourceAction={false}
														avatarSize={40}
														isReply
														placeholder={"Your reply..."}
													/>
												</InputProvider>
											</ListProvider>
										</ModalProvider>
									</ToastProvider>
								</AuthContext.Provider>
							</DataProviderContext.Provider>
						</IntlProvider>
					</IconProvider>
				</ConfigProvider>
			</BrowserRouter>,
		);

		expect(queryByText("Your reply...")).toBeInTheDocument();
		expect(queryByText(debate.positions[0].name)).toBeInTheDocument();
		expect(queryByText(debate.positions[1].name)).toBeInTheDocument();
		expect(queryByText(currentUser.full_name)).not.toBeInTheDocument();
	});

	it("should be disabled", () => {
		const { queryByText } = render(
			<BrowserRouter>
				<ConfigProvider>
					<IconProvider library={regularIcons}>
						<IntlProvider locale="en">
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<AuthContext.Provider
									value={{ currentUser: currentUser, isLoggedIn: true }}
								>
									<ToastProvider>
										<ModalProvider>
											<ListProvider>
												<InputProvider>
													<ArgumentInput
														onSubmit={callback}
														groupId={debate.id}
														groupName={debate.name}
														positions={debate.positions}
														disabledPositions={[]}
														disabled
														listId={"argumentList"}
														positionId={debate.positions[0].id}
														hideSourceAction={false}
														avatarSize={48}
														placeholder={"Add an argument..."}
													/>
												</InputProvider>
											</ListProvider>
										</ModalProvider>
									</ToastProvider>
								</AuthContext.Provider>
							</DataProviderContext.Provider>
						</IntlProvider>
					</IconProvider>
				</ConfigProvider>
			</BrowserRouter>,
		);

		expect(queryByText("Debate is closed")).toBeInTheDocument();
	});

	it("should display side modal if the disabledPositions is set", async () => {
		const { queryByText, getByText, getByTestId } = render(
			<BrowserRouter>
				<ConfigProvider>
					<IconProvider library={regularIcons}>
						<IntlProvider locale="en">
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<AuthContext.Provider
									value={{ currentUser: currentUser, isLoggedIn: true }}
								>
									<ToastProvider>
										<ModalProvider>
											<ListProvider>
												<InputProvider>
													<ArgumentInput
														onSubmit={() => {}}
														groupId={debate.id}
														groupName={debate.name}
														positions={debate.positions}
														disabledPositions={[
															{
																id: debate.positions[0].id,
																name: debate.positions[0].name,
															},
														]}
														listId={"argumentList"}
														positionId={debate.positions[0].id}
														hideSourceAction
														avatarSize={48}
														placeholder={"Add an argument..."}
													/>
												</InputProvider>
											</ListProvider>
										</ModalProvider>
									</ToastProvider>
								</AuthContext.Provider>
							</DataProviderContext.Provider>
						</IntlProvider>
					</IconProvider>
				</ConfigProvider>
			</BrowserRouter>,
		);

		expect(queryByText("Add an argument...")).toBeInTheDocument();
		expect(queryByText(debate.positions[0].name)).toBeInTheDocument();
		expect(queryByText(debate.positions[1].name)).toBeInTheDocument();

		const onSubmit = getByTestId("submit-button");
		expect(onSubmit).toBeInTheDocument();
		await act(async () => {
			await userEvent.click(onSubmit);
		});
	});

	it("should display error if the validation rules are not met", async () => {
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
								text: "I write",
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
		const targetUrlContent = {
			root: {
				children: [
					{
						children: [
							{
								detail: 0,
								format: 1,
								mode: "normal",
								style: "",
								text: "I write https://mysite.com",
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

			const setShortContent = (event) => {
				setInputRichContent(targetContent);
			};

			const setUrlContent = (event) => {
				setInputRichContent(targetUrlContent);
			};

			return (
				<>
					<div onClick={setShortContent}>Click to set short content</div>
					<div onClick={setUrlContent}>Click to set url content</div>
				</>
			);
		};

		const { getByTestId, queryByText, getByRole } = render(
			<BrowserRouter>
				<ConfigProvider>
					<IconProvider library={regularIcons}>
						<IntlProvider locale="en">
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<AuthContext.Provider
									value={{ currentUser: currentUser, isLoggedIn: true }}
								>
									<ToastProvider>
										<ModalProvider>
											<ListProvider>
												<InputProvider>
													<AddContentComponent />
													<ArgumentInput
														onSubmit={callback}
														groupId={debate.id}
														groupName={debate.name}
														positions={debate.positions}
														disabledPositions={[]}
														disabled
														listId={"argumentList"}
														positionId={debate.positions[0].id}
														hideSourceAction={false}
														avatarSize={48}
														placeholder={"Add an argument..."}
													/>
												</InputProvider>
											</ListProvider>
										</ModalProvider>
									</ToastProvider>
								</AuthContext.Provider>
							</DataProviderContext.Provider>
						</IntlProvider>
					</IconProvider>
				</ConfigProvider>
			</BrowserRouter>,
		);

		const input = getByTestId("argument-input");
		await userEvent.click(input);

		const onSubmit = getByTestId("submit-button");

		// Empty content
		await act(async () => {
			await userEvent.click(onSubmit);
		});
		expect(queryByText("content can't be empty.")).toBeInTheDocument();

		// Short content
		const setContentButton = screen.getByText("Click to set short content");
		await act(async () => {
			await userEvent.click(setContentButton);
		});
		expect(queryByText("I write")).toBeInTheDocument();

		await act(async () => {
			await userEvent.click(onSubmit);
		});
		expect(
			queryByText("content is too short. It must be at least 3 long."),
		).toBeInTheDocument();

		// Url content
		const setUrlContentButton = screen.getByText("Click to set url content");
		await act(async () => {
			await userEvent.click(setUrlContentButton);
		});
		expect(queryByText("I write https://mysite.com")).toBeInTheDocument();
		expect(
			queryByText("content must not contain any links"),
		).toBeInTheDocument();

		// await act(async () => { await userEvent.click(onSubmit) });
	});

	it("should call submit callback", async () => {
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

		const { getByTestId, queryByText, getByRole } = render(
			<BrowserRouter>
				<ConfigProvider>
					<IconProvider library={regularIcons}>
						<IntlProvider locale="en">
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<AuthContext.Provider
									value={{ currentUser: currentUser, isLoggedIn: true }}
								>
									<ToastProvider>
										<ModalProvider>
											<ListProvider>
												<InputProvider>
													<AddContentComponent />
													<ArgumentInput
														onSubmit={callback}
														groupId={debate.id}
														groupName={debate.name}
														positions={debate.positions}
														disabledPositions={[]}
														disabled
														listId={"argumentList"}
														positionId={debate.positions[0].id}
														hideSourceAction={false}
														avatarSize={48}
														placeholder={"Add an argument..."}
													/>
												</InputProvider>
											</ListProvider>
										</ModalProvider>
									</ToastProvider>
								</AuthContext.Provider>
							</DataProviderContext.Provider>
						</IntlProvider>
					</IconProvider>
				</ConfigProvider>
			</BrowserRouter>,
		);

		const input = getByTestId("argument-input");
		await act(async () => {
			await userEvent.click(input);
		});

		const setContentButton = screen.getByText("Click to set content");
		await act(async () => {
			await userEvent.click(setContentButton);
		});
		expect(queryByText("I write an argument")).toBeInTheDocument();

		const onSubmit = getByTestId("submit-button");
		await act(async () => {
			await userEvent.click(onSubmit);
		});
		expect(callback).toHaveBeenCalled();
	});

	it("should focus editor when autoFocus is true", async () => {
		const { getByRole } = render(
			<BrowserRouter>
				<ConfigProvider>
					<IconProvider library={regularIcons}>
						<IntlProvider locale="en">
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<AuthContext.Provider
									value={{ currentUser: currentUser, isLoggedIn: true }}
								>
									<ToastProvider>
										<ModalProvider>
											<ListProvider>
												<InputProvider>
													<ArgumentInput
														onSubmit={callback}
														groupId={debate.id}
														groupName={debate.name}
														positions={debate.positions}
														disabledPositions={[]}
														listId={"argumentList"}
														positionId={debate.positions[0].id}
														hideSourceAction={true}
														avatarSize={48}
														placeholder={"Add an argument..."}
														autoFocus
													/>
												</InputProvider>
											</ListProvider>
										</ModalProvider>
									</ToastProvider>
								</AuthContext.Provider>
							</DataProviderContext.Provider>
						</IntlProvider>
					</IconProvider>
				</ConfigProvider>
			</BrowserRouter>,
		);

		const editor = getByRole("textbox");
		await act(async () => {
			await new Promise((r) => setTimeout(r, 0));
		});
		expect(document.activeElement).toBe(editor);
	});

	it("should focus editor when activeOnInit is true", async () => {
		Element.prototype.scrollIntoView = vi.fn();
		const { getByRole } = render(
			<BrowserRouter>
				<ConfigProvider>
					<IconProvider library={regularIcons}>
						<IntlProvider locale="en">
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<AuthContext.Provider
									value={{ currentUser: currentUser, isLoggedIn: true }}
								>
									<ToastProvider>
										<ModalProvider>
											<ListProvider>
												<InputProvider>
													<ArgumentInput
														onSubmit={callback}
														groupId={debate.id}
														groupName={debate.name}
														positions={debate.positions}
														disabledPositions={[]}
														listId={"argumentList"}
														positionId={debate.positions[0].id}
														hideSourceAction={true}
														avatarSize={48}
														placeholder={"Add an argument..."}
														activeOnInit
													/>
												</InputProvider>
											</ListProvider>
										</ModalProvider>
									</ToastProvider>
								</AuthContext.Provider>
							</DataProviderContext.Provider>
						</IntlProvider>
					</IconProvider>
				</ConfigProvider>
			</BrowserRouter>,
		);

		const editor = getByRole("textbox");
		await act(async () => {
			await new Promise((r) => setTimeout(r, 100));
		});
		expect(document.activeElement).toBe(editor);
		expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
	});

	it("should store the pending reply before requiring authentication", async () => {
		clearPendingReply();
		const { getByTestId } = render(
			<BrowserRouter>
				<ConfigProvider>
					<IconProvider library={regularIcons}>
						<IntlProvider locale="en">
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<AuthContext.Provider value={{ currentUser: {}, isLoggedIn: false }}>
									<ToastProvider>
										<ModalProvider>
											<ListProvider>
												<InputProvider>
													<ArgumentInput
														onSubmit={callback}
														groupId={debate.id}
														groupName={debate.name}
														positions={debate.positions}
														disabledPositions={[]}
														listId={"argumentList"}
														parentId={argument.id}
														ancestorIds={[argument.id]}
														positionId={debate.positions[0].id}
														hideSourceAction={false}
														avatarSize={40}
														placeholder={"Add an argument..."}
													/>
												</InputProvider>
											</ListProvider>
										</ModalProvider>
									</ToastProvider>
								</AuthContext.Provider>
							</DataProviderContext.Provider>
						</IntlProvider>
					</IconProvider>
				</ConfigProvider>
			</BrowserRouter>,
		);
		await userEvent.click(getByTestId("argument-input"));
		await act(async () => {
			await userEvent.click(getByTestId("submit-button"));
		});
		expect(readPendingReply()).toMatchObject({
			groupId: debate.id,
			parentId: argument.id,
			ancestorIds: [argument.id],
		});
		clearPendingReply();
	});
	
	it("should render correctly when there is no position", () => {
		const { queryByText } = render(
			<BrowserRouter>
				<ConfigProvider>
					<IconProvider library={regularIcons}>
						<IntlProvider locale="en">
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<AuthContext.Provider
									value={{ currentUser: currentUser, isLoggedIn: true }}
								>
									<ToastProvider>
										<ModalProvider>
											<ListProvider>
												<InputProvider>
													<ArgumentInput
														onSubmit={callback}
														groupId={debate.id}
														groupName={debate.name}
														positions={[]}
														disabledPositions={[]}
														listId={"argumentList"}
														positionId={null}
														hideSourceAction={false}
														avatarSize={48}
														placeholder={"Add an argument..."}
													/>
												</InputProvider>
											</ListProvider>
										</ModalProvider>
									</ToastProvider>
								</AuthContext.Provider>
							</DataProviderContext.Provider>
						</IntlProvider>
					</IconProvider>
				</ConfigProvider>
			</BrowserRouter>,
		);

		expect(queryByText("Add an argument...")).toBeInTheDocument();
		expect(queryByText("Your position")).not.toBeInTheDocument();
	});
	const writtenContent = {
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

	const InputWithProviders = ({ provider, children, onSubmit = callback }) => (
		<BrowserRouter>
			<ConfigProvider>
				<IconProvider library={regularIcons}>
					<IntlProvider locale="en">
						<DataProviderContext.Provider value={{ dataProvider: provider }}>
							<AuthContext.Provider
								value={{ currentUser: currentUser, isLoggedIn: true }}
							>
								<ToastProvider>
									<ModalProvider>
										<ListProvider>
											<InputProvider>
												{children}
												<ArgumentInput
													onSubmit={onSubmit}
													groupId={debate.id}
													groupName={debate.name}
													positions={debate.positions}
													disabledPositions={[]}
													listId={"argumentList"}
													positionId={debate.positions[0].id}
													hideSourceAction
													avatarSize={48}
													placeholder={"Add an argument..."}
												/>
											</InputProvider>
										</ListProvider>
									</ModalProvider>
								</ToastProvider>
							</AuthContext.Provider>
						</DataProviderContext.Provider>
					</IntlProvider>
				</IconProvider>
			</ConfigProvider>
		</BrowserRouter>
	);

	const SetWrittenContent = () => {
		const { setInputRichContent } = useInput();

		return (
			<div onClick={() => setInputRichContent(writtenContent)}>
				Click to set content
			</div>
		);
	};

	const SetEditedContent = () => {
		const { setInputContent } = useInput();

		return (
			<div
				onClick={() =>
					setInputContent({
						id: faker.number.int(),
						content: "I write an argument",
						rich_content: JSON.stringify(writtenContent),
						sources: [],
						position: { id: debate.positions[0].id },
					})
				}
			>
				Click to edit content
			</div>
		);
	};

	it("should keep the content and notify the user when the submission fails", async () => {
		const submissionCallback = vi.fn();
		const post = vi.fn(() => Promise.reject(new Error("Network Error")));
		const failingProvider = dataProvider(
			{ ...httpClient, post },
			"https://mock.example.api",
		);

		render(
			<InputWithProviders
				provider={failingProvider}
				onSubmit={submissionCallback}
			>
				<SetWrittenContent />
			</InputWithProviders>,
		);

		await act(async () => {
			await userEvent.click(screen.getByTestId("argument-input"));
		});
		await act(async () => {
			await userEvent.click(screen.getByText("Click to set content"));
		});
		expect(screen.queryByText("I write an argument")).toBeInTheDocument();

		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});

		expect(post).toHaveBeenCalledTimes(1);
		expect(submissionCallback).not.toHaveBeenCalled();
		expect(screen.queryByText("I write an argument")).toBeInTheDocument();
		expect(
			screen.getByText(
				"Your contribution could not be sent. Please try again.",
			),
		).toBeInTheDocument();
	});

	it("should notify the user with a dedicated message when the submission is rate limited", async () => {
		const submissionCallback = vi.fn();
		const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const post = vi.fn(() => Promise.reject({ response: { status: 429 } }));
		const rateLimitedProvider = dataProvider(
			{ ...httpClient, post },
			"https://mock.example.api",
		);

		try {
			render(
				<InputWithProviders
					provider={rateLimitedProvider}
					onSubmit={submissionCallback}
				>
					<SetWrittenContent />
				</InputWithProviders>,
			);

			await act(async () => {
				await userEvent.click(screen.getByTestId("argument-input"));
			});
			await act(async () => {
				await userEvent.click(screen.getByText("Click to set content"));
			});

			await act(async () => {
				await userEvent.click(screen.getByTestId("submit-button"));
			});

			expect(post).toHaveBeenCalledTimes(1);
			expect(submissionCallback).not.toHaveBeenCalled();
			expect(screen.queryByText("I write an argument")).toBeInTheDocument();
			expect(
				screen.getByText("Your contribution could not be sent. Please try again in a few moments."),
			).toBeInTheDocument();
		} finally {
			errorSpy.mockRestore();
		}
	});

	it("should keep the content and notify the user when the update fails", async () => {
		Element.prototype.scrollIntoView = vi.fn();
		Range.prototype.getBoundingClientRect = vi.fn(() => ({
			top: 0,
			left: 0,
			bottom: 0,
			right: 0,
			width: 0,
			height: 0,
		}));
		const patch = vi.fn(() => Promise.reject(new Error("Network Error")));
		const failingProvider = dataProvider(
			{ ...httpClient, patch },
			"https://mock.example.api",
		);

		render(
			<InputWithProviders provider={failingProvider}>
				<SetEditedContent />
			</InputWithProviders>,
		);

		await act(async () => {
			await userEvent.click(screen.getByText("Click to edit content"));
		});

		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});

		expect(patch).toHaveBeenCalledTimes(1);
		expect(screen.queryByText("I write an argument")).toBeInTheDocument();
		expect(
			screen.getByText(
				"Your contribution could not be saved. Please try again.",
			),
		).toBeInTheDocument();
	});

	it("should send a single request when submitted twice during a pending request", async () => {
		const post = vi.fn(() => new Promise(() => {}));
		const pendingProvider = dataProvider(
			{ ...httpClient, post },
			"https://mock.example.api",
		);

		render(
			<InputWithProviders provider={pendingProvider}>
				<SetWrittenContent />
			</InputWithProviders>,
		);

		await act(async () => {
			await userEvent.click(screen.getByTestId("argument-input"));
		});
		await act(async () => {
			await userEvent.click(screen.getByText("Click to set content"));
		});

		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});
		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});

		expect(post).toHaveBeenCalledTimes(1);
	});

	it("should clear the editor once the submission is confirmed", async () => {
		const submissionCallback = vi.fn();

		render(
			<InputWithProviders provider={data} onSubmit={submissionCallback}>
				<SetWrittenContent />
			</InputWithProviders>,
		);

		await act(async () => {
			await userEvent.click(screen.getByTestId("argument-input"));
		});
		await act(async () => {
			await userEvent.click(screen.getByText("Click to set content"));
		});
		expect(screen.queryByText("I write an argument")).toBeInTheDocument();

		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});

		expect(submissionCallback).toHaveBeenCalledTimes(1);
		expect(screen.queryByText("I write an argument")).not.toBeInTheDocument();
	});

	it("should remove the local draft after a successful submission", async () => {
		const storageKey = `TextEditor:content_Argument${debate.id}`;
		window.localStorage.setItem(
			storageKey,
			JSON.stringify({ editorState: JSON.stringify(writtenContent) }),
		);
		const submissionCallback = vi.fn();

		render(
			<InputWithProviders provider={data} onSubmit={submissionCallback} />,
		);

		await act(async () => {
			await userEvent.click(screen.getByTestId("argument-input"));
		});
		expect(await screen.findByText("I write an argument")).toBeInTheDocument();

		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});

		expect(submissionCallback).toHaveBeenCalledTimes(1);
		expect(window.localStorage.getItem(storageKey)).toBeNull();
		window.localStorage.removeItem(storageKey);
	});

	it("should keep the content when the API reports a failed creation", async () => {
		const submissionCallback = vi.fn();
		const post = vi.fn(() => Promise.resolve({ data: { success: false } }));
		const rejectingProvider = dataProvider(
			{ ...httpClient, post },
			"https://mock.example.api",
		);

		render(
			<InputWithProviders
				provider={rejectingProvider}
				onSubmit={submissionCallback}
			>
				<SetWrittenContent />
			</InputWithProviders>,
		);

		await act(async () => {
			await userEvent.click(screen.getByTestId("argument-input"));
		});
		await act(async () => {
			await userEvent.click(screen.getByText("Click to set content"));
		});

		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});

		expect(post).toHaveBeenCalledTimes(1);
		expect(submissionCallback).not.toHaveBeenCalled();
		expect(screen.queryByText("I write an argument")).toBeInTheDocument();
		expect(
			screen.getAllByText(
				"Your contribution could not be sent. Please try again.",
			).length,
		).toBeGreaterThan(0);
	});

	it("should keep the content when the API reports a failed update", async () => {
		Element.prototype.scrollIntoView = vi.fn();
		Range.prototype.getBoundingClientRect = vi.fn(() => ({
			top: 0,
			left: 0,
			bottom: 0,
			right: 0,
			width: 0,
			height: 0,
		}));
		const patch = vi.fn(() => Promise.resolve({ data: { success: false } }));
		const rejectingProvider = dataProvider(
			{ ...httpClient, patch },
			"https://mock.example.api",
		);

		render(
			<InputWithProviders provider={rejectingProvider}>
				<SetEditedContent />
			</InputWithProviders>,
		);

		await act(async () => {
			await userEvent.click(screen.getByText("Click to edit content"));
		});

		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});

		expect(patch).toHaveBeenCalledTimes(1);
		expect(screen.queryByText("I write an argument")).toBeInTheDocument();
		expect(
			screen.getAllByText(
				"Your contribution could not be saved. Please try again.",
			).length,
		).toBeGreaterThan(0);
	});

	it("should clear the editor once the update is confirmed", async () => {
		Element.prototype.scrollIntoView = vi.fn();
		Range.prototype.getBoundingClientRect = vi.fn(() => ({
			top: 0,
			left: 0,
			bottom: 0,
			right: 0,
			width: 0,
			height: 0,
		}));
		const patch = vi.fn(() =>
			Promise.resolve({
				data: {
					success: true,
					data: {
						resource: {
							id: faker.number.int(),
							content: "I write an argument",
							rich_content: JSON.stringify(writtenContent),
							sources: [],
							position: { id: debate.positions[0].id },
						},
					},
				},
			}),
		);
		const updatingProvider = dataProvider(
			{ ...httpClient, patch },
			"https://mock.example.api",
		);

		render(
			<InputWithProviders provider={updatingProvider}>
				<SetEditedContent />
			</InputWithProviders>,
		);

		await act(async () => {
			await userEvent.click(screen.getByText("Click to edit content"));
		});

		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});

		expect(patch).toHaveBeenCalledTimes(1);
		expect(screen.queryByText("I write an argument")).not.toBeInTheDocument();
	});

	it("should disable the submit button while the submission is pending", async () => {
		const post = vi.fn(() => new Promise(() => {}));
		const pendingProvider = dataProvider(
			{ ...httpClient, post },
			"https://mock.example.api",
		);

		render(
			<InputWithProviders provider={pendingProvider}>
				<SetWrittenContent />
			</InputWithProviders>,
		);

		await act(async () => {
			await userEvent.click(screen.getByTestId("argument-input"));
		});
		await act(async () => {
			await userEvent.click(screen.getByText("Click to set content"));
		});

		expect(screen.getByTestId("submit-button")).not.toBeDisabled();

		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});

		expect(screen.getByTestId("submit-button")).toBeDisabled();
	});

	it("should release the editor when the request times out", async () => {
		vi.useFakeTimers();
		const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		try {
			const post = vi.fn(
				(url, data, config) =>
					new Promise((_, reject) => {
						setTimeout(
							() => reject(new Error(`timeout of ${config.timeout}ms exceeded`)),
							config.timeout,
						);
					}),
			);
			const pendingProvider = dataProvider(
				{ ...httpClient, post },
				"https://mock.example.api",
			);
			const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

			render(
				<InputWithProviders provider={pendingProvider}>
					<SetWrittenContent />
				</InputWithProviders>,
			);

			await user.click(screen.getByTestId("argument-input"));
			await user.click(screen.getByText("Click to set content"));
			await user.click(screen.getByTestId("submit-button"));
			expect(screen.getByTestId("submit-button")).toBeDisabled();

			await act(async () => {
				await vi.advanceTimersByTimeAsync(20000);
			});

			expect(screen.getByTestId("submit-button")).not.toBeDisabled();
			expect(
				screen.getAllByText(
					"Your contribution could not be sent. Please try again.",
				).length,
			).toBeGreaterThan(0);
			expect(screen.queryByText("I write an argument")).toBeInTheDocument();
			expect(post.mock.calls[0][2].timeout).toBe(20000);
		} finally {
			vi.useRealTimers();
			errorSpy.mockRestore();
		}
	});

	const renderInRestrictedComments = (provider, isSubscriber) =>
		render(
			<BrowserRouter>
				<ConfigProvider
					config={{
						comments: {
							subscribersOnly: true,
							subscriptionModal: { title: "Abonnez-vous" },
						},
					}}
				>
					<IconProvider library={regularIcons}>
						<IntlProvider locale="en">
							<DataProviderContext.Provider value={{ dataProvider: provider }}>
								<AuthContext.Provider
									value={{
										currentUser: { ...currentUser, is_subscriber: isSubscriber },
										isLoggedIn: true,
									}}
								>
									<ToastProvider>
										<ModalProvider>
											<ListProvider>
												<InputProvider>
													<ModuleContext.Provider value="comments">
														<SetWrittenContent />
														<ArgumentInput
															onSubmit={callback}
															groupId={debate.id}
															groupName={debate.name}
															positions={[]}
															disabledPositions={[]}
															listId={"argumentList"}
															positionId={null}
															hideSourceAction
															avatarSize={48}
															placeholder={"Add an argument..."}
														/>
													</ModuleContext.Provider>
												</InputProvider>
											</ListProvider>
										</ModalProvider>
									</ToastProvider>
								</AuthContext.Provider>
							</DataProviderContext.Provider>
						</IntlProvider>
					</IconProvider>
				</ConfigProvider>
			</BrowserRouter>,
		);

	it("should open the subscription modal instead of submitting for a non-subscriber", async () => {
		const post = vi.fn(httpClient.post);
		renderInRestrictedComments(
			dataProvider({ ...httpClient, post }, "https://mock.example.api"),
			false,
		);

		expect(screen.queryByTestId("submit-button")).not.toBeInTheDocument();
		await act(async () => {
			await userEvent.click(screen.getByTestId("argument-input"));
		});

		expect(await screen.findByText("Abonnez-vous")).toBeInTheDocument();
		expect(post).not.toHaveBeenCalled();
	});

	it("should let a subscriber submit in a restricted module", async () => {
		const post = vi.fn(httpClient.post);
		renderInRestrictedComments(
			dataProvider({ ...httpClient, post }, "https://mock.example.api"),
			true,
		);

		await act(async () => {
			await userEvent.click(screen.getByTestId("argument-input"));
		});
		await act(async () => {
			await userEvent.click(screen.getByText("Click to set content"));
		});
		await act(async () => {
			await userEvent.click(screen.getByTestId("submit-button"));
		});

		expect(post).toHaveBeenCalledTimes(1);
		expect(screen.queryByText("Abonnez-vous")).not.toBeInTheDocument();
	});
});
