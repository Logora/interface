import { faker } from "@faker-js/faker";
import { AuthContext } from "@logora/debate/auth/use_auth";
import { ConfigProvider } from "@logora/debate/data/config_provider";
import { DataProviderContext } from "@logora/debate/data/data_provider";
import { ModalProvider } from "@logora/debate/dialog/modal";
import { ResponsiveProvider } from "@logora/debate/hooks/use_responsive";
import { IconProvider } from "@logora/debate/icons/icon_provider";
import * as regularIcons from "@logora/debate/icons/regular_icons";
import { ListProvider } from "@logora/debate/list/list_provider";
import { act, render, screen } from "@testing-library/react";
import React from "react";
import { IntlProvider } from "react-intl";
import { BrowserRouter } from "react-router-dom";
import { VotePaginatedList } from "./VotePaginatedList";

const currentUser = { id: faker.number.int() };

const ListItem = (props) => <p>{props.item.name}</p>;

const buildDataProvider = (getList) => ({
	getList,
	create: vi.fn(),
	update: vi.fn(),
	delete: vi.fn(),
	getOne: vi.fn(),
});

describe("VotePaginatedList with a mixed list", () => {
	it("should skip entries whose voteableIdFormat returns undefined", async () => {
		const getList = vi.fn((resource) => {
			if (resource === "votes") {
				return Promise.resolve({ data: { success: true, data: [] } });
			}
			return Promise.resolve({
				data: {
					success: true,
					data: [
						{ entry_key: "proposal_1", id: 1, name: "Proposal" },
						{ entry_key: "reply_1", id: 1, name: "Reply" },
					],
				},
			});
		});

		await act(async () => {
			render(
				<BrowserRouter>
					<ConfigProvider config={{}}>
						<IntlProvider locale="en">
							<ListProvider>
								<IconProvider library={regularIcons}>
									<ResponsiveProvider>
										<DataProviderContext.Provider
											value={{ dataProvider: buildDataProvider(getList) }}
										>
											<AuthContext.Provider
												value={{ currentUser, isLoggedIn: true }}
											>
												<ModalProvider>
													<VotePaginatedList
														currentListId={"mixedList"}
														resource={"/items"}
														voteableType={"Proposal"}
														voteableIdFormat={(entry) =>
															entry.name === "Reply" ? undefined : entry.id
														}
														uniqueIdKey={"entry_key"}
														loadingComponent={null}
														resourcePropName={"item"}
														perPage={10}
														withPagination={false}
														countless={true}
														display="column"
													>
														<ListItem />
													</VotePaginatedList>
												</ModalProvider>
											</AuthContext.Provider>
										</DataProviderContext.Provider>
									</ResponsiveProvider>
								</IconProvider>
							</ListProvider>
						</IntlProvider>
					</ConfigProvider>
				</BrowserRouter>,
			);
		});

		expect(screen.getByText("Proposal")).toBeTruthy();
		expect(screen.getByText("Reply")).toBeTruthy();

		const votesCall = getList.mock.calls.find(
			([resource]) => resource === "votes",
		);
		expect(votesCall).toBeTruthy();
		// Only the proposal id reaches the vote scope: the reply id is skipped.
		expect(String(votesCall[1].voteable_id)).toEqual("1");
	});
});
