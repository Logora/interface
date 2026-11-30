import { VoteContext, VoteProvider } from "@logora/debate/vote/vote_provider";
import React from "react";
import { PaginatedList } from "./PaginatedList";

export const VotePaginatedList = (props) => {
	const loadVotes = (elements, context) => {
		if (props.onElementsLoad) {
			props.onElementsLoad(elements);
		}
		// A mixed list can hold entries that are not voted in this scope (e.g. replies
		// next to proposals): voteableIdFormat may skip them by returning undefined.
		context.addVoteableIds(
			elements
				.map((e) => (props.voteableIdFormat ? props.voteableIdFormat(e) : e.id))
				.filter((id) => id !== undefined && id !== null),
		);
	};

	return (
		<VoteProvider voteableType={props.voteableType}>
			<VoteContext.Consumer>
				{(context) => (
					<PaginatedList
						{...props}
						{...context}
						onElementsLoad={(elements) => loadVotes(elements, context)}
					/>
				)}
			</VoteContext.Consumer>
		</VoteProvider>
	);
};
