import {
	DataProviderContext,
	dataProvider,
} from "@logora/debate/data/data_provider";
import { StandardErrorBoundary } from "@logora/debate/error/standard_error_boundary";
import { ResponsiveProvider } from "@logora/debate/hooks/use_responsive";
import { IconProvider } from "@logora/debate/icons/icon_provider";
import { ListProvider, useList } from "@logora/debate/list/list_provider";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { IntlProvider } from "react-intl";
import { BrowserRouter, HashRouter } from "react-router-dom";
import { PaginatedList } from "./PaginatedList";

import { faker } from "@faker-js/faker";
import * as regularIcons from "@logora/debate/icons/regular_icons";

const createElement = () => {
	return {
		id: faker.string.numeric(6),
		name: faker.music.songName(),
	};
};

const httpClient = {
	get: () =>
		Promise.resolve({
			status: 200,
			data: {
				success: true,
				data: Array.from({ length: 3 }, createElement),
			},
		}),
};

const ListItem = (props) => {
	return <p>{props.item.name}</p>;
};

const data = dataProvider(httpClient, "https://mock.example.api");

const DefaultList = () => {
	return (
		<BrowserRouter>
			<IntlProvider locale="en">
				<ListProvider>
					<IconProvider library={regularIcons}>
						<ResponsiveProvider>
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<PaginatedList
									currentListId={"itemList"}
									resource={"items"}
									sort={"-created_at"}
									resourcePropName={"item"}
									perPage={10}
									withPagination={false}
									countless={true}
									display="column"
									perPageParam={"porut"}
								>
									<ListItem />
								</PaginatedList>
							</DataProviderContext.Provider>
						</ResponsiveProvider>
					</IconProvider>
				</ListProvider>
			</IntlProvider>
		</BrowserRouter>
	);
};

describe("PaginatedList", () => {
	let mock;

	beforeEach(() => {
		mock = vi.spyOn(httpClient, "get");
	});

	afterEach(() => {
		mock.mockRestore();
		mock.mockClear();
	});

	it("should render a basic list with correct content", async () => {
		await act(async () => {
			render(<DefaultList />);
		});

		expect(mock).toHaveBeenCalled();
		expect(screen.getAllByTestId("list-item")).toHaveLength(3);
	});

	it("should show the specific loader component passed as props ", async () => {
		render(
			<BrowserRouter>
				<IntlProvider locale="en">
					<ListProvider>
						<IconProvider library={regularIcons}>
							<ResponsiveProvider>
								<DataProviderContext.Provider value={{ dataProvider: data }}>
									<PaginatedList
										currentListId={"itemList"}
										resource={"items"}
										sort={"-created_at"}
										resourcePropName={"item"}
										perPage={1}
										withPagination
										display="column"
										numberElements={3}
										loadingComponent={<p>Loading...</p>}
									>
										<ListItem />
									</PaginatedList>
								</DataProviderContext.Provider>
							</ResponsiveProvider>
						</IconProvider>
					</ListProvider>
				</IntlProvider>
			</BrowserRouter>,
		);

		await act(async () => {
			expect(screen.getAllByText("Loading...")).toBeTruthy();
		});
	});

	it("should trow an error when data loading fails ", async () => {
		mock.mockImplementation(() =>
			Promise.reject({
				status: 500,
				data: {},
			}),
		);

		await act(async () => {
			render(
				<BrowserRouter>
					<StandardErrorBoundary>
						<IntlProvider locale="en">
							<ListProvider>
								<IconProvider library={regularIcons}>
									<ResponsiveProvider>
										<DataProviderContext.Provider
											value={{ dataProvider: data }}
										>
											<PaginatedList
												currentListId={"itemList"}
												resource={"items"}
												sort={"-created_at"}
												resourcePropName={"item"}
												perPage={1}
												withPagination
												display="column"
												numberElements={3}
												loadingComponent={<p>Loading...</p>}
											>
												<ListItem />
											</PaginatedList>
										</DataProviderContext.Provider>
									</ResponsiveProvider>
								</IconProvider>
							</ListProvider>
						</IntlProvider>
					</StandardErrorBoundary>
				</BrowserRouter>,
			);
		});

		expect(screen.getByText("Error when loading content.")).toBeTruthy();
	});

	it("should render a fallback message when no data is retrieved", async () => {
		mock.mockResolvedValue({
			status: 200,
			data: {
				success: true,
				data: [],
			},
		});

		await act(async () => {
			render(<DefaultList />);
		});

		expect(mock).toHaveBeenCalled();
		expect(screen.queryAllByTestId("list-item")).toHaveLength(0);
		expect(screen.queryByText("No items for now.")).toBeTruthy();
	});

	it("should render a list with a pagination button", async () => {
		mock.mockResolvedValue({
			status: 200,
			data: {
				success: true,
				data: Array.from({ length: 1 }, createElement),
			},
		});

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											sort={"-created_at"}
											resourcePropName={"item"}
											perPage={1}
											numberElements={3}
											display="column"
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenCalled();
		expect(screen.getAllByTestId("list-item")).toHaveLength(1);
		expect(screen.getByText("See more")).toBeTruthy();
	});

	it("should render a list with a search bar", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											sort={"-created_at"}
											resourcePropName={"item"}
											perPage={1}
											display="column"
											numberElements={3}
											searchBar
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenCalled();
		expect(screen.getAllByTestId("list-item")).toHaveLength(3);
		expect(screen.getByText("Search")).toBeTruthy();
	});

	it("should render a list with a title", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											sort={"-created_at"}
											resourcePropName={"item"}
											perPage={1}
											display="column"
											numberElements={3}
											title={"My title"}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenCalled();
		expect(screen.getAllByTestId("list-item")).toHaveLength(3);
		expect(screen.getByText("My title")).toBeTruthy();
	});

	it("should render a list with a sort select", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											sort={"-created_at"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											display="column"
											numberElements={3}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenCalled();
		expect(screen.getAllByTestId("list-item")).toHaveLength(3);
		expect(screen.queryByText("recent")).toBeTruthy();
	});

	it("should render an empty list with a component passed as props", async () => {
		mock.mockResolvedValue({
			status: 200,
			data: {
				success: true,
				data: [],
			},
		});

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											sort={"-created_at"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											display="column"
											numberElements={3}
											emptyListComponent={<p>Empty list</p>}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenCalled();
		expect(screen.queryByText("Empty list")).toBeTruthy();
		expect(screen.queryByText("Aucun élément pour le moment.")).toBeFalsy();
	});

	it("should call api on sort select click", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											display="column"
											numberElements={3}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&api_key=",
		);

		const dropdownFirstOption = screen.getByText(/recent/i);
		expect(screen.queryByText(/oldest/i)).toBeNull();

		await userEvent.click(dropdownFirstOption);

		const oldestSortButton = screen.getByText(/oldest/i);
		expect(oldestSortButton).toBeTruthy();
		await userEvent.click(oldestSortButton);
	});

	it("should call api on pagination click", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											display="column"
											numberElements={10}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenLastCalledWith(
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&api_key=",
		);
		expect(mock).toHaveBeenCalledTimes(1);

		expect(screen.getAllByTestId("list-item")).toHaveLength(3);
		const paginationButton = screen.getByText(/See more/i);
		expect(paginationButton).toBeTruthy();

		await userEvent.click(paginationButton);
		expect(mock).toHaveBeenCalled();
		expect(screen.getAllByTestId("list-item")).toHaveLength(6);
	});

	it("should call api correctly after pagination and sort click", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											display="column"
											numberElements={10}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "-oldest",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenLastCalledWith(
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&api_key=",
		);
		expect(mock).toHaveBeenCalledTimes(1);
		expect(screen.getAllByTestId("list-item")).toHaveLength(3);

		const paginationButton = screen.getByText(/See more/i);
		expect(paginationButton).toBeTruthy();
		await userEvent.click(paginationButton);

		expect(mock).toHaveBeenLastCalledWith(
			"https://mock.example.api/items?page=2&per_page=1&sort=-created_at&api_key=",
		);
		expect(mock).toHaveBeenCalledTimes(2);
		expect(screen.getAllByTestId("list-item")).toHaveLength(6);

		const dropdownFirstOption = screen.getByText(/recent/i);
		expect(screen.queryByText(/oldest/i)).toBeNull();

		await userEvent.click(dropdownFirstOption);

		const oldestSortButton = screen.getByText(/oldest/i);
		expect(oldestSortButton).toBeTruthy();
		await userEvent.click(oldestSortButton);

		expect(mock).toHaveBeenLastCalledWith(
			"https://mock.example.api/items?page=1&per_page=1&sort=-oldest&api_key=",
		);
		expect(mock).toHaveBeenCalledTimes(3);
		expect(screen.getAllByTestId("list-item")).toHaveLength(3);
	});

	it("should call api with query params if passed as props", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											display="column"
											numberElements={3}
											query={"test"}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&query=test&api_key=",
		);
	});

	it("should call api when using searchbar", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											display="column"
											numberElements={3}
											searchBar
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&api_key=",
		);

		const searchInput = screen.getByTestId("input_search_query");
		await userEvent.click(searchInput);

		expect(screen.getByText(/Search/i)).toBeTruthy();
		await userEvent.keyboard("test");
		await userEvent.keyboard("[Enter]");
		expect(mock).toHaveBeenCalled();
	});

	it("should call onElementClick when clicking list item", async () => {
		const callback = vi.fn();

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											display="column"
											numberElements={3}
											onElementClick={callback}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&api_key=",
		);
		const firstElm = screen.queryAllByTestId("list-item")[0];
		expect(firstElm).toBeTruthy();

		const secondElm = screen.queryAllByTestId("list-item")[1];
		expect(secondElm).toBeTruthy();

		await userEvent.click(firstElm);
		expect(callback).toHaveBeenCalled();

		await userEvent.click(secondElm);
		expect(callback).toHaveBeenCalled();
	});

	it("should render emptyText prop if no emptyListComponent is passed", async () => {
		mock.mockResolvedValue({
			status: 200,
			data: {
				success: true,
				data: [],
			},
		});

		const callback = vi.fn();

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											display="column"
											numberElements={3}
											onElementClick={callback}
											emptyText={"Empty text"}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&api_key=",
		);
		const emptyText = screen.getByText(/Empty text/i);
		expect(emptyText).toBeTruthy();
	});

	it("should call api with countless prop if passed", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											countless={true}
											display="column"
											numberElements={3}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&countless=true&api_key=",
		);
	});
	it("should paginate with countless without total header", async () => {
		mock.mockResolvedValueOnce({
			status: 200,
			data: { success: true, data: [createElement(), createElement()] },
		});
		mock.mockResolvedValueOnce({
			status: 200,
			data: { success: true, data: [createElement()] },
		});
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={2}
											sort={"-created_at"}
											countless={true}
											display="column"
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenLastCalledWith(
			"https://mock.example.api/items?page=1&per_page=2&sort=-created_at&countless=true&api_key=",
		);
		expect(mock).toHaveBeenCalledTimes(1);
		expect(screen.getAllByTestId("list-item")).toHaveLength(2);

		const paginationButton = screen.getByText(/See more/i);
		await userEvent.click(paginationButton);

		expect(mock).toHaveBeenLastCalledWith(
			"https://mock.example.api/items?page=2&per_page=2&sort=-created_at&countless=true&api_key=",
		);
		expect(mock).toHaveBeenCalledTimes(2);
		expect(screen.getAllByTestId("list-item")).toHaveLength(3);
		expect(screen.queryByText(/See more/i)).toBeNull();
	});

	it("should hide pagination when countless first batch is shorter than per page", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={10}
											sort={"-created_at"}
											countless={true}
											display="column"
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenCalledTimes(1);
		expect(screen.getAllByTestId("list-item")).toHaveLength(3);
		expect(screen.queryByText(/See more/i)).toBeNull();
	});

	it("should render unique elements", async () => {
		mock.mockResolvedValue({
			status: 200,
			data: {
				success: true,
				data: [
					{ id: 1, name: "First item" },
					{ id: 1, name: "First item" },
					{ id: 3, name: "Third item" },
				],
			},
		});

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											display="column"
											numberElements={3}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&api_key=",
		);
		expect(screen.queryAllByText("First item").length).toEqual(1);
		expect(screen.getByText("First item")).toBeTruthy();
		expect(screen.queryByText("Second item")).toBeFalsy();
		expect(screen.getByText("Third item")).toBeTruthy();
	});

	it("should call api with first sortOption from props (getInitSort func)", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											display="column"
											numberElements={3}
											sortOptions={[
												{
													name: "test",
													value: "-test",
													type: "sort",
													text: "test",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&sort=-test&api_key=",
		);
	});

	it('should call onUpdateTotal func if passed as prop and headers["total"] is present', async () => {
		mock.mockResolvedValue({
			status: 200,
			headers: {
				total: 3,
			},
			data: {
				success: true,
				data: [
					{ id: 1, name: "First item" },
					{ id: 2, name: "Second item" },
					{ id: 3, name: "Third item" },
				],
			},
		});

		const callback = vi.fn();

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											display="column"
											onUpdateTotal={callback}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&api_key=",
		);
		expect(callback).toHaveBeenNthCalledWith(1, 3);
	});

	it("should call api with first sortOptions filter type from props (getInitFilters func)", async () => {
		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											display="column"
											numberElements={3}
											sortOptions={[
												{
													name: "popular",
													value: "true",
													type: "filter",
													textKey: "info.sort_by_popular",
												},
												{
													name: "recent",
													value: "-created_at",
													textKey: "info.sort_by_newest",
												},
												{
													name: "old",
													value: "+created_at",
													textKey: "info.sort_by_oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&popular=true&api_key=",
		);
	});

	it("should use transformData filter func if passed as prop", async () => {
		mock.mockResolvedValue({
			status: 200,
			headers: {
				total: 3,
			},
			data: {
				success: true,
				data: [
					{ id: 1, name: "First item" },
					{ id: 2, name: "Second item" },
					{ id: 3, name: "Third item" },
				],
			},
		});

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											display="column"
											transformData={(elm) => elm.id !== 1}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&api_key=",
		);
		expect(screen.queryByText("First item")).toBeFalsy();
		expect(screen.getByText("Second item")).toBeTruthy();
		expect(screen.getByText("Third item")).toBeTruthy();
	});

	it("should call onElementsLoad if passed as props", async () => {
		const callback = vi.fn();

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											withPagination
											display="column"
											numberElements={3}
											onElementsLoad={callback}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&api_key=",
		);
		expect(callback).toHaveBeenCalled();
	});

	it("should add elements through useList hook", async () => {
		const myElements = Array.from({ length: 4 }, createElement);

		const AddElementsComponent = () => {
			const list = useList();

			const handleAdd = () => {
				list.add("itemList", myElements);
			};

			return <button onClick={handleAdd}>Add elements</button>;
		};

		const callback = vi.fn();

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ResponsiveProvider>
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<IconProvider library={regularIcons}>
									<ListProvider>
										<AddElementsComponent />
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											sort={"-created_at"}
											resourcePropName={"item"}
											perPage={10}
											withPagination={false}
											countless={true}
											display="column"
											onElementsLoad={callback}
										>
											<ListItem />
										</PaginatedList>
									</ListProvider>
								</IconProvider>
							</DataProviderContext.Provider>
						</ResponsiveProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(screen.getAllByTestId("list-item")).toHaveLength(3);

		const addButton = screen.getByText("Add elements");
		expect(addButton).toBeTruthy();

		await act(async () => {
			await userEvent.click(addButton);
		});

		expect(screen.getAllByTestId("list-item")).toHaveLength(7);
	});

	it("should only remove the element matching uniqueIdKey when ids collide", async () => {
		const mixedElements = [
			{ id: "1", entry_key: "proposal_1", name: "Proposal one" },
			{ id: "1", entry_key: "reply_1", name: "Reply one" },
			{ id: "2", entry_key: "proposal_2", name: "Proposal two" },
		];
		const mixedData = dataProvider(
			{
				get: () =>
					Promise.resolve({
						status: 200,
						data: { success: true, data: mixedElements },
					}),
			},
			"https://mock.example.api",
		);

		const RemoveElementComponent = () => {
			const list = useList();
			return (
				<button
					type="button"
					onClick={() => list.remove("mixedList", [mixedElements[1]])}
				>
					Remove reply
				</button>
			);
		};

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ResponsiveProvider>
							<DataProviderContext.Provider value={{ dataProvider: mixedData }}>
								<IconProvider library={regularIcons}>
									<ListProvider>
										<RemoveElementComponent />
										<PaginatedList
											currentListId={"mixedList"}
											resource={"items"}
											sort={"-created_at"}
											resourcePropName={"item"}
											perPage={10}
											withPagination={false}
											countless={true}
											display="column"
											uniqueIdKey={"entry_key"}
										>
											<ListItem />
										</PaginatedList>
									</ListProvider>
								</IconProvider>
							</DataProviderContext.Provider>
						</ResponsiveProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(screen.getAllByTestId("list-item")).toHaveLength(3);

		await act(async () => {
			await userEvent.click(screen.getByText("Remove reply"));
		});

		expect(screen.getAllByTestId("list-item")).toHaveLength(2);
		expect(screen.getByText("Proposal one")).toBeTruthy();
		expect(screen.queryByText("Reply one")).toBeNull();
		expect(screen.getByText("Proposal two")).toBeTruthy();
	});

	it("should use callback if passed on pagination click", async () => {
		const callback = vi.fn();

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											resourcePropName={"item"}
											perPage={1}
											display="column"
											numberElements={10}
											onLoadNewPage={callback}
											sortOptions={[
												{
													name: "recent",
													value: "-created_at",
													type: "sort",
													text: "recent",
												},
												{
													name: "old",
													type: "sort",
													value: "+created_at",
													text: "oldest",
												},
											]}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenLastCalledWith(
			"https://mock.example.api/items?page=1&per_page=1&sort=-created_at&api_key=",
		);
		expect(mock).toHaveBeenCalledTimes(1);

		expect(screen.getAllByTestId("list-item")).toHaveLength(3);
		const paginationButton = screen.getByText(/See more/i);
		expect(paginationButton).toBeTruthy();

		await userEvent.click(paginationButton);
		expect(callback).toHaveBeenCalled();
	});

	it("should call api with tag_id filter from the tagId URL param on mount, with a single call", async () => {
		window.history.pushState({}, "", "/?tagId=42");

		await act(async () => {
			render(<DefaultList />);
		});

		expect(mock).toHaveBeenCalledTimes(1);
		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&porut=10&sort=-created_at&countless=true&tag_id=42&api_key=",
		);

		window.history.pushState({}, "", "/");
	});

	it("should call api with tag_id filter from the tagId param when using a HashRouter (tenants with router: hash)", async () => {
		window.history.pushState({}, "", "/#/?tagId=42");

		await act(async () => {
			render(
				<HashRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											sort={"-created_at"}
											resourcePropName={"item"}
											perPage={10}
											withPagination={false}
											countless={true}
											display="column"
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</HashRouter>,
			);
		});

		expect(mock).toHaveBeenCalledTimes(1);
		expect(mock).toHaveBeenNthCalledWith(
			1,
			"https://mock.example.api/items?page=1&per_page=10&sort=-created_at&countless=true&tag_id=42&api_key=",
		);

		window.history.pushState({}, "", "/");
	});

	it("should apply pending list.update when PaginatedList mounts after update dispatch", async () => {
		const initialElements = [
			{ id: 1, name: "First item" },
			{ id: 2, name: "Second item" },
			{ id: 3, name: "Third item" },
		];

		mock.mockResolvedValue({
			status: 200,
			data: { success: true, data: initialElements },
		});

		let externalList = null;
		const DeferredMount = () => {
			const list = useList();
			const [showList, setShowList] = React.useState(false);
			externalList = list;
			return (
				<>
					<button onClick={() => setShowList(true)}>Show list</button>
					{showList && (
						<PaginatedList
							currentListId={"itemList"}
							resource={"items"}
							sort={"-created_at"}
							resourcePropName={"item"}
							perPage={10}
							withPagination={false}
							countless={true}
							display="column"
						>
							<ListItem />
						</PaginatedList>
					)}
				</>
			);
		};

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ResponsiveProvider>
							<DataProviderContext.Provider value={{ dataProvider: data }}>
								<IconProvider library={regularIcons}>
									<ListProvider>
										<DeferredMount />
									</ListProvider>
								</IconProvider>
							</DataProviderContext.Provider>
						</ResponsiveProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		await act(async () => {
			externalList.update("itemList", [
				{ id: 2, name: "Updated second item" },
			]);
		});

		await act(async () => {
			await userEvent.click(screen.getByText("Show list"));
		});

		expect(screen.getByText("Updated second item")).toBeTruthy();
	});

	it("should stop pagination when loading more returns a 404", async () => {
		mock.mockResolvedValueOnce({
			status: 200,
			data: {
				success: true,
				data: Array.from({ length: 1 }, createElement),
			},
		});
		mock.mockRejectedValueOnce({ response: { status: 404 } });

		const onHasMoreChange = vi.fn();

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											sort={"-created_at"}
											resourcePropName={"item"}
											perPage={1}
											numberElements={3}
											countless={true}
											display="column"
											onHasMoreChange={onHasMoreChange}
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenCalledTimes(1);
		expect(screen.getByText("See more")).toBeTruthy();

		await act(async () => {
			await userEvent.click(screen.getByText("See more"));
		});

		expect(mock).toHaveBeenCalledTimes(2);
		expect(screen.queryByText("See more")).toBeFalsy();
		expect(onHasMoreChange).toHaveBeenLastCalledWith(false);
	});

	it("should rearm pagination when the list is reloaded after a 404", async () => {
		mock.mockResolvedValueOnce({
			status: 200,
			data: {
				success: true,
				data: Array.from({ length: 1 }, createElement),
			},
		});
		mock.mockRejectedValueOnce({ response: { status: 404 } });
		mock.mockResolvedValueOnce({
			status: 200,
			data: {
				success: true,
				data: Array.from({ length: 1 }, createElement),
			},
		});

		const renderList = (sortValue) => (
			<BrowserRouter>
				<IntlProvider locale="en">
					<ListProvider>
						<IconProvider library={regularIcons}>
							<ResponsiveProvider>
								<DataProviderContext.Provider value={{ dataProvider: data }}>
									<PaginatedList
										currentListId={"itemList"}
										resource={"items"}
										sort={sortValue}
										resourcePropName={"item"}
										perPage={1}
										numberElements={3}
										countless={true}
										display="column"
									>
										<ListItem />
									</PaginatedList>
								</DataProviderContext.Provider>
							</ResponsiveProvider>
						</IconProvider>
					</ListProvider>
				</IntlProvider>
			</BrowserRouter>
		);

		let rerender;
		await act(async () => {
			({ rerender } = render(renderList("-created_at")));
		});

		await act(async () => {
			await userEvent.click(screen.getByText("See more"));
		});

		expect(mock).toHaveBeenCalledTimes(2);
		expect(screen.queryByText("See more")).toBeFalsy();

		await act(async () => {
			rerender(renderList("-oldest"));
		});

		expect(mock).toHaveBeenLastCalledWith(
			"https://mock.example.api/items?page=1&per_page=1&sort=-oldest&countless=true&api_key=",
		);
		expect(mock).toHaveBeenCalledTimes(3);
		expect(screen.getByText("See more")).toBeTruthy();
	});

	it("should hide the button on a 404 when countless is not requested", async () => {
		mock.mockResolvedValueOnce({
			status: 200,
			data: {
				success: true,
				data: Array.from({ length: 1 }, createElement),
			},
		});
		mock.mockRejectedValueOnce({ response: { status: 404 } });

		await act(async () => {
			render(
				<BrowserRouter>
					<IntlProvider locale="en">
						<ListProvider>
							<IconProvider library={regularIcons}>
								<ResponsiveProvider>
									<DataProviderContext.Provider value={{ dataProvider: data }}>
										<PaginatedList
											currentListId={"itemList"}
											resource={"items"}
											sort={"-created_at"}
											resourcePropName={"item"}
											perPage={1}
											numberElements={10}
											display="column"
										>
											<ListItem />
										</PaginatedList>
									</DataProviderContext.Provider>
								</ResponsiveProvider>
							</IconProvider>
						</ListProvider>
					</IntlProvider>
				</BrowserRouter>,
			);
		});

		expect(mock).toHaveBeenCalledTimes(1);
		expect(screen.getByText("See more")).toBeTruthy();

		await act(async () => {
			await userEvent.click(screen.getByText("See more"));
		});

		expect(mock).toHaveBeenCalledTimes(2);
		expect(screen.queryByText("See more")).toBeFalsy();
	});
});

