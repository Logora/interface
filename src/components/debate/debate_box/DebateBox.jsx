import { Link } from "@logora/debate/action/link";
import { useConfig, useRoutes } from "@logora/debate/data/config_provider";
import { Tooltip } from "@logora/debate/dialog/tooltip";
import { useResponsive } from "@logora/debate/hooks/use_responsive";
import { Icon } from "@logora/debate/icons/icon";
import { useTranslatedContent } from "@logora/debate/translation/translated_content";
import { Avatar } from "@logora/debate/user/avatar";
import cx from "classnames";
import React from "react";
import { FormattedMessage, useIntl } from "react-intl";
import styles from "./DebateBox.module.scss";

export const DebateBox = ({ debate }) => {
	const config = useConfig();
	const routes = useRoutes();
	const intl = useIntl();
	const { isMobile } = useResponsive();
	const votesCount = debate.votes_count ?? {};
	const participants = debate.participants ?? [];
	const totalVotes =
		votesCount.total ||
		Object.values(votesCount).reduce(
			(sum, value) => sum + Number.parseFloat(value),
			0,
		) ||
		0;
	const positions = debate.group_context?.positions ?? [];
	const winningPosition = positions.length
		? positions.reduce((a, b) =>
				Number.parseInt(votesCount[b.id]) > Number.parseInt(votesCount[a.id])
					? b
					: a,
			)
		: undefined;
	const name = useTranslatedContent(
		debate.name,
		debate.language,
		"name",
		debate.translation_entries,
	);
	const winningPositionName = useTranslatedContent(
		winningPosition?.name,
		winningPosition?.language,
		"name",
		winningPosition?.translation_entries,
	);

	const getPercentageValue = (voteCount, totalVotes) => {
		if (totalVotes == 0 || voteCount == 0) {
			return 0;
		}
		return Math.round(100 * (voteCount / totalVotes));
	};

	const displayParticipant = (participant, index) => {
		return (
			<div className={styles.debateParticipantItem} key={index}>
				<Link
					to={routes.userShowLocation.toUrl({ userSlug: participant.hash_id })}
				>
					<Avatar
						avatarUrl={participant.image_url}
						userName={participant.full_name}
						isOnline={new Date(participant.last_activity) > Date.now()}
						showTooltip
					/>
				</Link>
			</div>
		);
	};

	return (
		<div className={styles.debateBox}>
			<div className={styles.debateBoxHeader}>
				<div className={styles.debateBoxImageBox}>
					<Link
						to={routes.debateShowLocation.toUrl({ debateSlug: debate.slug })}
						className={styles.imageLink}
					>
						<img
							data-tid={"view_debate_image"}
							loading={"lazy"}
							className={styles.debateBoxImage}
							src={debate.banner_image_url}
							height={200}
							alt={
								debate?.image_alt
									? debate.image_alt
									: intl.formatMessage({
											id: "debate.debate_box.alt_debate_image",
											defaultMessage: "Debate image",
										})
							}
							title={
								debate?.image_alt
									? debate.image_alt
									: intl.formatMessage({
											id: "debate.debate_box.alt_debate_image",
											defaultMessage: "Debate image",
										})
							}
						/>
					</Link>
					{debate.is_active === false && (
						<div className={styles.inactiveDebate}>
							<FormattedMessage
								id="debate.debate_box.debate_is_inactive"
								defaultMessage={"Debate is ended"}
							/>
						</div>
					)}
				</div>
				{debate.group_context.author &&
					debate.group_context.author.is_admin === false && (
						<div className={styles.debateSuggestion}>
							<Icon name="suggestion" width={15} height={15} />
							<span className={styles.authorSuggestion}>
								<FormattedMessage
									id="debate.debate_box.suggestion_author_short"
									defaultMessage={"Suggested by"}
								/>
								<span className={styles.authorName}>
									{debate.group_context.author.full_name}
								</span>
							</span>
						</div>
					)}
			</div>
			<div className={styles.debateBoxBody}>
				<div className={styles.debateBoxTitle} title={name.translatedContent}>
					{config?.actions?.allowDebateBranding === true &&
						debate.sub_application?.logo && (
							<span className={styles.subApplication}>
								<img
									data-tid={"view_debate_image"}
									loading={"lazy"}
									src={debate.sub_application.logo}
									alt={`Logo ${config.display_name}`}
								/>
								{debate.sub_application.name}
							</span>
						)}
					<Link
						to={routes.debateShowLocation.toUrl({ debateSlug: debate.slug })}
					>
						<>
							{isMobile ? (
								<div
									data-tid={"view_debate_title"}
									className={cx(styles.debateTitle, styles.debateTitleMobile)}
								>
									{name.translatedContent}
								</div>
							) : (
								<div
									data-tid={"view_debate_title"}
									className={styles.debateTitle}
								>
									{name.translatedContent}
								</div>
							)}
						</>
					</Link>
				</div>
				<div className={styles.debateBoxFooter}>
					<div className={styles.debateParticipantsBox}>
						{participants.length === 0 ? (
							<span className={styles.debateParticipantsEmpty}>
								{intl.formatMessage({
									id: "debate.debate_box.fallback_no_participants",
									defaultMessage: "No participants",
								})}
							</span>
						) : (
							<>
								{participants.map(displayParticipant)}
								{debate.participants_count > 3 && (
									<div className={styles.debateParticipantItem}>
										<Tooltip
											text={intl.formatMessage({
												id: "debate.debate_box.participants_count",
												defaultMessage: "Number of debaters",
											})}
										>
											<Link
												to={routes.debateShowLocation.toUrl({
													debateSlug: debate.slug,
												})}
											>
												<div className={styles.participantsCountBox}>
													+
													{intl.formatNumber(debate.participants_count - 3, {
														notation: "compact",
														maximumFractionDigits: 1,
														roundingMode: "floor",
													})}
												</div>
											</Link>
										</Tooltip>
									</div>
								)}
							</>
						)}
					</div>
					{config.modules.votes === false ||
					debate.allow_votes === false ? null : (
						<div className={styles.debateBoxNumbers}>
							<div
								className={styles.debateBoxNumbersText}
								title={
									winningPosition
										? `${getPercentageValue(votesCount[winningPosition.id] || 0, totalVotes)} % ${winningPositionName.translatedContent}`
										: undefined
								}
							>
								{winningPosition && (
									<>
										<span className={styles.debateBoxPercentage}>
											{getPercentageValue(
												votesCount[winningPosition.id] || 0,
												totalVotes,
											)}
											{"\u00A0"}%
										</span>
										<span className={styles.debateBoxPositionName}>
											{winningPositionName.translatedContent}
										</span>
									</>
								)}
							</div>
						</div>
					)}
				</div>
			</div>
		</div>
	);
};
