import { Button } from "@logora/debate/action/button";
import { Link } from "@logora/debate/action/link";
import { useAuth } from "@logora/debate/auth/use_auth";
import { useConfig } from "@logora/debate/data/config_provider";
import { useDataProvider } from "@logora/debate/data/data_provider";
import { useToast } from "@logora/debate/dialog/toast_provider";
import { useAuthRequired } from "@logora/debate/hooks/use_auth_required";
import { Icon } from "@logora/debate/icons/icon";
import { ProgressBar } from "@logora/debate/progress/progress_bar";
import { useTranslatedContent } from "@logora/debate/translation/translated_content";
import { useSessionStorageState } from "@logora/debate/hooks/use_session_storage_state";
import cx from "classnames";
import React, { useState, useEffect } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { useLocation } from "react-router";
import styles from "./VoteBox.module.scss";

export const VoteBox = ({
	numberVotes,
	votePositions,
	voteableType,
	voteableId,
	redirectUrl,
	displayColumn,
	textAlignLeft,
	showTotal = true,
	voteBoxClassName,
	buttonContainerClassName,
	buttonClassName,
	showResultClassName,
	onVote,
	onVoteCountsChange,
	disabled = false,
	showVotesCommentsNumber = false,
	commentsCount,
	hideShowResultButton = false,
}) => {
	const [isLoadingVote, setIsLoadingVote] = useState(true);
	const [currentVote, setCurrentVote] = useState(undefined);
	const [showResults, setShowResults] = useState(false);
	const [isCancellingVote, setIsCancellingVote] = useState(false);
	const [totalVotes, setTotalVotes] = useState(
		Number.parseFloat(numberVotes.total) ||
		Object.values(numberVotes).reduce(
			(sum, value) => sum + Number.parseFloat(value),
			0,
		) ||
		0,
	);
	const firstPosition = useTranslatedContent(
		votePositions[0]?.name,
		votePositions[0]?.language,
		"name",
		votePositions[0]?.translation_entries,
	);
	const secondPosition = useTranslatedContent(
		votePositions[1]?.name,
		votePositions[1]?.language,
		"name",
		votePositions[1]?.translation_entries,
	);
	const neutralPosition = useTranslatedContent(
		votePositions[2]?.name,
		votePositions[2]?.language,
		"name",
		votePositions[2]?.translation_entries,
	);
	const [savedVote, setSavedVote, removeSavedVote] = useSessionStorageState(
		"storedUserVote",
		{},
	);
	const [savedUserSide, setSavedUserSide, removeSavedUserSide] =
		useSessionStorageState("userSide", {});
	const { toast } = useToast() || {};

	const initVotesCount = () => {
		const votesCountObj = {};
		votePositions?.forEach(
			(position) =>
			(votesCountObj[position.id] = {
				count: Number.parseFloat(numberVotes[position.id]) || 0,
				percentage:
					totalVotes === 0
						? 0
						: Math.round(
							100 * ((numberVotes[position.id] || 0) / totalVotes),
						),
			}),
		);

		return votesCountObj;
	};
	const [votesCount, setVotesCount] = useState(initVotesCount());

	const requireAuthentication = useAuthRequired();
	const location = useLocation();
	const api = useDataProvider();
	const config = useConfig();
	const intl = useIntl();
	const { isLoggedIn, isLoggingIn, authError } = useAuth();

	useEffect(() => {
		if (isLoggingIn === false || authError) {
			if (isLoggedIn && !authError) {
				getVote(voteableId);
			} else {
				setIsLoadingVote(false);
			}
		}
	}, [isLoggingIn, isLoggedIn, authError]);

	useEffect(() => {
		if (isLoadingVote === false && !redirectUrl) {
			const [initVote, positionId] = getStoredVote();
			if (initVote) {
				if (!positionId) {
					setShowResults(true);
				} else {
					handleVote(positionId);
				}
			}
		}
	}, [isLoadingVote]);

	useEffect(() => {
		if (onVote) {
			onVote(currentVote);
		}
	}, [currentVote]);

	useEffect(() => {
		onVoteCountsChange?.({ total: totalVotes, counts: votesCount });
	}, [totalVotes, votesCount]);

	const getStoredVote = () => {
		if (savedVote && Object.keys(savedVote).length !== 0) {
			const isSameTarget =
				savedVote.groupId === voteableId &&
				savedVote.voteableType === voteableType;

			if (!isSameTarget) {
				removeSavedVote();
				return [false, false];
			}

			return [true, savedVote.positionId];
		}

		const urlParams = new URLSearchParams(
			typeof window !== "undefined" ? window.location.search : location.search,
		);
		const initVote = Boolean(urlParams.get("initVote"));
		const positionId = Number.parseInt(urlParams.get("positionId")) || false;

		return [initVote, positionId];
	};

	const getVote = (debateId) => {
		setIsLoadingVote(true);
		if (onVote) {
			onVote(currentVote);
		}
		api
			.getOneWithToken("votes", `${voteableType.toLowerCase()}/${debateId}`, {})
			.then((response) => {
				if (response.data.data.resource) {
					setCurrentVote(response.data.data.resource);
					setShowResults(true);
					setIsLoadingVote(false);
				} else {
					setIsLoadingVote(false);
					setShowResults(false);
				}
			})
			.catch((error) => {
				setIsLoadingVote(false);
			});
	};

	const getPercentageValue = (voteCount, totalVotes) => {
		return totalVotes === 0 ? 0 : Math.round(100 * (voteCount / totalVotes));
	};

	const restoreVotes = ({ counts, total, vote }) => {
		setVotesCount(counts);
		setTotalVotes(total);
		setCurrentVote(vote);
	};

	const voteAction = (positionId) => {
		const data = {
			voteable_id: voteableId,
			voteable_type: voteableType || "Group",
			position_id: positionId,
		};
		const userSideToSave = {
			groupId: voteableId,
			voteableType: voteableType,
			positionId: positionId,
		};
		setSavedUserSide(userSideToSave);
		const previousVotes = {
			counts: votesCount,
			total: totalVotes,
			vote: currentVote,
		};
		const confirmVote = (response) => {
			if (response.data.success) {
				setCurrentVote(response.data.data.resource);
				toast(
					intl.formatMessage({
						id: "header.vote_confirm_modal",
						defaultMessage: "Your vote has been saved !",
					}),
					{ type: "success" },
				);
			} else {
				restoreVotes(previousVotes);
			}
		};
		const rejectVote = () => restoreVotes(previousVotes);
		if (currentVote) {
			updateVote(positionId, currentVote.position_id);
			showResults === false && toggleResults();
			if (positionId !== currentVote.position_id) {
				api.update("votes", currentVote.id, data).then(confirmVote, rejectVote);
			}
		} else {
			addVote(positionId);
			toggleResults();
			api.create("votes", data).then(confirmVote, rejectVote);
		}
	};

	const addVote = (positionId) => {
		const newCount = votesCount[positionId].count + 1;
		const newTotal = totalVotes + 1;
		const newVotesCount = {};
		votePositions.forEach((element) => {
			if (positionId === element.id) {
				newVotesCount[element.id] = {
					count: newCount,
					percentage: getPercentageValue(newCount, newTotal),
				};
			} else {
				const newElementCount = votesCount[element.id].count;
				newVotesCount[element.id] = {
					count: newElementCount,
					percentage: getPercentageValue(newElementCount, newTotal),
				};
			}
		});
		setVotesCount(newVotesCount);
		setTotalVotes(newTotal);
	};

	const updateVote = (newPosition, previousPosition) => {
		if (previousPosition === newPosition) {
			return;
		}
		const newVotesCount = { ...votesCount };
		// The current vote can point to a position that is no longer listed:
		// there is no counter to decrement in that case.
		if (votesCount[previousPosition]) {
			const previousCount = Math.max(votesCount[previousPosition].count - 1, 0);
			newVotesCount[previousPosition] = {
				count: previousCount,
				percentage: getPercentageValue(previousCount, totalVotes),
			};
		}
		if (votesCount[newPosition]) {
			const newCount = votesCount[newPosition].count + 1;
			newVotesCount[newPosition] = {
				count: newCount,
				percentage: getPercentageValue(newCount, totalVotes),
			};
		}
		setVotesCount(newVotesCount);
	};

	const removeVote = (positionId) => {
		const newTotal = Math.max(totalVotes - 1, 0);
		const newVotesCount = {};
		votePositions.forEach((element) => {
			const currentCount = votesCount[element.id]?.count ?? 0;
			// The cancelled vote can point to a position that is no longer listed:
			// only the total decreases in that case.
			const elementCount =
				element.id === positionId ? Math.max(currentCount - 1, 0) : currentCount;
			newVotesCount[element.id] = {
				count: elementCount,
				percentage: getPercentageValue(elementCount, newTotal),
			};
		});
		setVotesCount(newVotesCount);
		setTotalVotes(newTotal);
	};

	const cancelVote = () => {
		if (!currentVote || isCancellingVote) {
			return;
		}
		const previousVotes = {
			counts: votesCount,
			total: totalVotes,
			vote: currentVote,
		};
		const failCancel = () => {
			restoreVotes(previousVotes);
			toast?.(
				intl.formatMessage({
					id: "vote.vote_box.cancel_failed",
					defaultMessage: "Your vote could not be cancelled.",
				}),
				{ type: "error" },
			);
		};
		removeVote(currentVote.position_id);
		setIsCancellingVote(true);
		api.delete("votes", currentVote.id).then(
			(response) => {
				setIsCancellingVote(false);
				if (response.data?.success) {
					// The vote is only cleared once the server confirmed the deletion:
					// showing the "not voted" state any earlier is what made the vote
					// come back on the next page load.
					setCurrentVote(undefined);
					setShowResults(false);
					removeSavedUserSide();
					removeSavedVote();
				} else {
					failCancel();
				}
			},
			() => {
				setIsCancellingVote(false);
				failCancel();
			},
		);
	};
	const getRedirectUrl = (positionId) => {
		const searchParams = new URLSearchParams({
			initVote: "true",
			...(positionId && { positionId: positionId }),
		});
		return redirectUrl + `?${searchParams.toString()}`;
	};

	const handleVote = (positionId) => {
		if (isLoadingVote) {
			// We don't know the user's current vote yet, so we must not create a
			// duplicate one. This matches the vote_box disabled state below.
			return;
		}
		if (isLoggedIn) {
			if (Object.keys(votesCount).includes(positionId.toString())) {
				voteAction(positionId);
				removeSavedVote();
			}
		} else {
			if (Object.keys(votesCount).includes(positionId.toString())) {
				const voteToSave = {
					groupId: voteableId,
					voteableType: voteableType,
					positionId: positionId,
				};
				setSavedVote(voteToSave);
			}
			requireAuthentication({ loginAction: "vote" });
		}
	};

	const toggleResults = () => {
		if (showResults) {
			removeSavedUserSide();
		}
		setShowResults(!showResults);
	};

	const displayVotePosition = (position, index) => {
		let currentPositionName;
		if (index === 0) {
			currentPositionName = firstPosition.translatedContent;
		} else if (index === 1) {
			currentPositionName = secondPosition.translatedContent;
		} else if (index === 2) {
			currentPositionName = neutralPosition.translatedContent;
		}

		const isButton = typeof window !== "undefined" && !redirectUrl;

		return (
			<div
				key={index}
				className={cx(styles.voteAction, {
					[styles.buttonAlignLeft]: styles.buttonAlignLeft,
				})}
			>
				<Button
					data-tid={"action_vote"}
					type="button"
					title={currentPositionName}
					className={cx(styles.voteButton, {
						[styles.textAlignLeft]: textAlignLeft,
						[buttonClassName]: buttonClassName,
					})}
					onClick={isButton ? () => handleVote(position.id) : null}
					disabled={disabled || (isButton && isLoadingVote)}
					data-testid={"voteButton"}
					to={isButton ? null : getRedirectUrl(position.id)}
					target={isButton ? null : "_top"}
					rel={isButton ? null : "nofollow"}
					external={isButton ? null : true}
				>
					<div
						data-tid={"action_vote"}
						className={cx(styles.voteButtonThesis, {
							[styles.voteButtonThesisSynthesisMobile]: !displayColumn,
						})}
					>
						{currentPositionName}
					</div>
				</Button>
			</div>
		);
	};

	const handleShowResults = () => {
		if (isLoggedIn || config.actions?.unloggedVoteResults === true) {
			setShowResults(true);
		} else {
			requireAuthentication({ loginAction: "vote" });
		}
	};

	return (
		<div
			className={cx(styles.voteBox, { [voteBoxClassName]: voteBoxClassName })}
		>
			<>
				{showResults || disabled ? (
					<div className={styles.voteResultsBox} data-testid={"voteResultsBox"}>
						<div className={styles.voteResults}>
							{votePositions.map((value, index) => {
								let currentPositionName;
								if (index === 0) {
									currentPositionName = firstPosition.translatedContent;
								} else if (index === 1) {
									currentPositionName = secondPosition.translatedContent;
								} else if (index === 2) {
									currentPositionName = neutralPosition.translatedContent;
								}
								return (
									<div key={index}>
										<div
											className={
												index > 0
													? cx(
														styles.voteProgressHeader,
														styles.voteProgressHeaderAgainst,
													)
													: styles.voteProgressHeader
											}
										>
											{currentPositionName}{" "}
											{currentVote && currentVote.position_id === value.id ? (
												<span
													title={
														intl.formatMessage({
															id: "vote.vote_box.vote_side",
														}) + currentPositionName
													}
													className={styles.sideIcon}
													aria-hidden="true"
												>
													<Icon name="checkbox" width={16} height={16} />
												</span>
											) : null}
										</div>
										<ProgressBar
											progress={votesCount[value.id].percentage / 100}
											goal={1}
											className={styles.progress}
											innerClassName={styles.progressBar}
										>
											{votesCount[value.id].percentage}%
										</ProgressBar>
									</div>
								);
							})}
						</div>
						<div className={styles.voteBoxFooter}>
							{showTotal && (
								<div className={styles.voteResultsNumberVoters}>
									<FormattedMessage
										id="vote.vote_box.votes"
										values={{ votesCount: totalVotes }}
										defaultMessage="{votesCount} votes"
									/>
								</div>
							)}
							{!disabled && (
								<div className={styles.voteFooterActions}>
									{currentVote ? (
										<>
											<button
												data-tid={"action_edit_vote"}
												className={styles.voteActionButton}
												type="button"
												onClick={toggleResults}
												disabled={isCancellingVote}
											>
												<FormattedMessage
													id="vote.vote_box.update"
													defaultMessage="Modify"
												/>
											</button>
											<button
												data-tid={"action_cancel_vote"}
												className={styles.voteActionButton}
												type="button"
												onClick={cancelVote}
												disabled={isCancellingVote}
											>
												<FormattedMessage
													id="vote.vote_box.cancel"
													defaultMessage="Cancel"
												/>
											</button>
										</>
									) : (
										!hideShowResultButton && (
											<button
												type="button"
												className={styles.voteActionButton}
												onClick={() => setShowResults(false)}
											>
												<FormattedMessage
													id="vote.vote_box.back"
													defaultMessage="Back to vote"
												/>
											</button>
										)
									)}
								</div>
							)}
						</div>
					</div>
				) : (
					<div className={styles.voteBoxActions}>
						<div
							className={cx(styles.voteBoxActionsBody, {
								[styles.voteBoxActionsBodyColumn]: displayColumn,
								[styles.voteBoxActionsBodyOutlined]: config.layout?.outlinedVoteButtons,
								[styles.voteBoxActionsBodyFilledNeutral]: config.layout?.filledNeutralVoteButton,
								[buttonContainerClassName]: buttonContainerClassName,
							})}
						>
							{votePositions.map((value, index) =>
								displayVotePosition(value, index),
							)}
						</div>
						{showVotesCommentsNumber && (
							<div className={styles.voteCommentCounts}>
								<div className={styles.debateNumberItem}>
									<Icon name="votebox" width={20} height={20} />
									<div className={styles.debateNumberLabel}>
										<FormattedMessage
											id="vote.vote_box.votes"
											values={{ votesCount: totalVotes }}
											defaultMessage="{votesCount} votes"
										/>
									</div>
								</div>
								<div className={styles.debateNumberItem}>
									<Icon name="chat" width={20} height={20} />
									<div className={styles.debateNumberLabel}>
										<FormattedMessage
											id="vote.vote_box.comments"
											values={{ count: commentsCount ?? 0 }}
											defaultMessage="{count} comments"
										/>
									</div>
								</div>
							</div>
						)}

						<div
							className={cx(
								styles.voteBoxActions,
								styles.voteBoxShowResultContainer,
								{ [showResultClassName]: showResultClassName },
							)}
						>
							<div className={styles.voteBoxShowResult}>
								{hideShowResultButton ? (
									!showResults && (
										<div className={styles.voteResultInfoText}>
											{intl.formatMessage({
												id: "vote.vote_box.result_after_vote",
												defaultMessage: "Le résultat s'affichera après le vote.",
											})}
										</div>
									)
								) : typeof window !== "undefined" && !redirectUrl ? (
									<button
										type="button"
										onClick={handleShowResults}
										data-tid="show_vote_result"
										data-testid="show-result"
										className={styles.showResultButton}
									>
										<span className={cx(styles.boldShowResult, styles.outlined)}>
											<FormattedMessage
												id="vote.vote_box.show_result"
												defaultMessage="Show result"
											/>
										</span>
									</button>
								) : (
									<Link
										to={getRedirectUrl(null)}
										rel="nofollow"
										data-tid="show_vote_result"
										target="_top"
										external
										data-testid={"show-result"}
									>
										<span className={cx(styles.boldShowResult, styles.outlined)}>
											<FormattedMessage
												id="vote.vote_box.show_result"
												defaultMessage="Show result"
											/>
										</span>
									</Link>
								)}
							</div>
						</div>
					</div>
				)}
			</>
		</div>
	);
};
