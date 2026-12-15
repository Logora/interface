import { Argument, ReplyFooter } from "@logora/debate/argument/argument";
import { useAuth } from "@logora/debate/auth/use_auth";
import { useConfig } from "@logora/debate/data/config_provider";
import { lexicalToHtml } from "@logora/debate/input/text_editor";
import { useList } from "@logora/debate/list/list_provider";
import { VotePaginatedList } from "@logora/debate/list/paginated_list";
import { UserContentSkeleton } from "@logora/debate/skeleton/user_content_skeleton";
import { SourceListItem } from "@logora/debate/source/source_list_item";
import { ReadMore } from "@logora/debate/text/read_more";
import { HashScroll } from "@logora/debate/tools/hash_scroll";
import { buildShareUrl } from "@logora/debate/tools/share_url";
import { useTranslatedContent } from "@logora/debate/translation/translated_content";
import { TranslationButton } from "@logora/debate/translation/translation_button";
import { ContentFooter } from "@logora/debate/user_content/content_footer";
import { ContentHeader } from "@logora/debate/user_content/content_header";
import { UpDownVoteBox } from "@logora/debate/vote/up_down_vote_box";
import cx from "classnames";
import React, { Suspense, lazy, useState, useEffect } from "react";
import { useIntl } from "react-intl";
import styles from "./ProposalBox.module.scss";

const ArgumentInput = lazy(() =>
	import("@logora/debate/input/argument_input").then((m) => ({
		default: m.ArgumentInput,
	})),
);

const ProposalWithReplies = ({ enabled, children }) =>
	enabled ? (
		<div className={styles.proposalWithReplies}>{children}</div>
	) : (
		children
	);

export const ProposalBox = ({
	proposal,
	disabled = false,
	fixedContentHeight,
	fitContent = false,
	enableEdition = true,
	enableReplies = false,
	hideFooter = false,
	showModerationFeedback,
	repliesThread,
}) => {
	const [richContent, setRichContent] = useState(null);
	const [flash, setFlash] = useState(false);
	const [showReplyInput, setShowReplyInput] = useState(false);
	const [expandReplies, setExpandReplies] = useState(false);
	const intl = useIntl();
	const config = useConfig();
	const list = useList();
	const { currentUser } = useAuth();
	const userIsBanned = currentUser?.moderation_status === "banned";
	const proposalId = `proposal_${proposal.id}`;
	const repliesListId = `proposal_${proposal.id}_reply_list`;
	const showReplies = enableReplies && !hideFooter;
	const repliesDisabled = disabled || userIsBanned;
	const maxNestingLevel = config?.actions?.maxNestingLevel ?? 3;
	const title = useTranslatedContent(
		proposal.title,
		proposal.language,
		"title",
		proposal.translation_entries,
	);
	const content = useTranslatedContent(
		proposal.content,
		proposal.language,
		"content",
		proposal.translation_entries,
	);

	useEffect(() => {
		if (!showReplies || !Array.isArray(repliesThread)) return;
		const firstLevelReply = repliesThread.find(
			(reply) =>
				reply.group_id === proposal.id &&
				reply.group_type === "Proposal" &&
				!reply.is_reply,
		);
		if (firstLevelReply) {
			list.add(repliesListId, [firstLevelReply]);
			setExpandReplies(true);
		}
	}, [repliesThread]);

	useEffect(() => {
		if (proposal.rich_content) {
			const rawContent = JSON.parse(proposal.rich_content);
			if (rawContent.hasOwnProperty("root")) {
				const html = lexicalToHtml(rawContent);
				setRichContent(html);
			}
		}
	}, [proposal.rich_content]);

	const resetTranslations = () => {
		title.toggleContent();
		content.toggleContent();
	};

	return (
		<HashScroll elementId={proposalId} onScroll={() => setFlash(true)}>
			<ProposalWithReplies enabled={showReplies}>
				<div
					className={cx(styles.proposalBoxContainer, { [styles.flash]: flash })}
					id={proposalId}
				>
					<ContentHeader
						author={proposal.author}
						tag={proposal.tag?.display_name}
						date={proposal.created_at}
						oneLine={false}
						showModerationFeedback={
							showModerationFeedback ??
							(proposal.status === "rejected" &&
								config.moderation?.showFeedback === true)
						}
						moderationReason={proposal.moderation_entry?.moderation_reason}
						moderationNotes={proposal.moderation_entry?.moderator_notes}
						moderationPolicyUrl={config.provider?.userGuideUrl}
					/>
					<div
						className={cx(styles.proposalBoxContent, {
							[styles.fixedHeight]: fixedContentHeight,
							[styles.withMinHeight]: !fitContent && !fixedContentHeight,
						})}
					>
						<div>
							<ReadMore
								content={
									<>
										{proposal.is_edited && (
											<div className={styles.edited}>
												{intl.formatMessage({
													id: "proposal.updated",
													defaultMessage: "Updated proposal",
												})}
											</div>
										)}
										<div className={styles.proposalTitle}>
											{title.translatedContent}
										</div>
										{richContent && !content.isTranslated ? (
											<div
												className={styles.proposalContent}
												// biome-ignore lint/security/noDangerouslySetInnerHtml: <explanation>
												dangerouslySetInnerHTML={{ __html: richContent }}
											/>
										) : (
											<div className={styles.proposalContent}>
												{content.translatedContent}
											</div>
										)}
										{(content.isTranslated || title.isTranslated) && (
											<TranslationButton
												language={proposal.language}
												callback={() => resetTranslations()}
											/>
										)}
									</>
								}
								lineCount={7}
								readMoreText={intl.formatMessage({
									id: "action.read_more",
									defaultMessage: "Read more",
								})}
								readLessText={intl.formatMessage({
									id: "action.read_less",
									defaultMessage: "Read less",
								})}
							/>
						</div>
						{proposal.sources?.length > 0 && (
							<div className={styles.proposalSourcesList}>
								{proposal.sources.map((source, index) => (
									<SourceListItem
										key={source.id}
										publisher={source.publisher}
										url={source.source_url}
										title={source.title}
										index={index}
									/>
								))}
							</div>
						)}
					</div>
					{!hideFooter && (
						<ContentFooter
							resource={proposal}
							disabled={disabled || userIsBanned}
							reportType={"Proposal"}
							deleteType={"proposals"}
							deleteListId={"proposalsList"}
							shareModalTitle={intl.formatMessage({ id: "share.proposal" })}
							shareUrl={buildShareUrl(config, "p", proposal.id)}
							shareTitle={intl.formatMessage({
								id: "share.proposal_title",
								defaultMessage: "Share a proposal",
							})}
							shareText={intl.formatMessage({
								id: "share.proposal_text",
								defaultMessage: "A proposal that may interest you",
							})}
							shareCode={`<iframe src="https://cdn.logora.com/embed.html?shortname=${config.shortname}&id=${proposal.id}&resource=proposal" frameborder="0" width="100%" height="335px" scrolling="no"></iframe>`}
							showShareCode={config?.actions?.hideCodeShare !== true}
							showActions={!proposal.author.consultation_id}
							enableEdition={enableEdition}
							enableReply={showReplies}
							handleReplyTo={() => setShowReplyInput((previous) => !previous)}
						>
							<UpDownVoteBox
								voteableType={"Proposal"}
								voteableId={proposal.id}
								totalUpvote={proposal.total_upvotes}
								totalDownvote={proposal.total_downvotes}
								disabled={
									disabled ||
									currentUser?.id === proposal?.author?.id ||
									userIsBanned
								}
								hideDownvotes={config?.actions?.hideDownvotes}
							/>
						</ContentFooter>
					)}
					{showReplies && (
						<ReplyFooter
							numberReplies={proposal.number_replies || 0}
							repliesAuthors={proposal.replies_authors || []}
							expandReplies={expandReplies}
							onToggleReplies={() => setExpandReplies((previous) => !previous)}
						/>
					)}
				</div>
				{showReplies && (showReplyInput || expandReplies) && (
					<div className={styles.proposalReplies}>
						{showReplyInput && (
							<Suspense fallback={null}>
								<ArgumentInput
									key={`ReplyProposal${proposal.id}`}
									argumentListId={repliesListId}
									groupId={proposal.id}
									groupType={"Proposal"}
									groupName={title.translatedContent}
									positions={[]}
									disabled={repliesDisabled}
									hideSourceAction={
										config?.actions?.disableUserSources || false
									}
									isReply
									autoFocus
									placeholder={intl.formatMessage({
										id: "input.reply_input.your_answer",
										defaultMessage: "Your answer",
									})}
									userGuideUrl={config?.provider?.userGuideUrl}
									hideUserGuideLink={config?.provider?.hideUserGuideLink}
									onSubmit={() => {
										setShowReplyInput(false);
										setExpandReplies(true);
									}}
								/>
							</Suspense>
						)}
						{expandReplies && (
							<div className={styles.repliesList}>
								<VotePaginatedList
									voteableType={"Message"}
									currentListId={repliesListId}
									loadingComponent={<UserContentSkeleton />}
									resource={"messages"}
									sort={"+created_at"}
									filters={{
										group_id: proposal.id,
										group_type: "Proposal",
										is_reply: false,
										status: "accepted",
									}}
									perPage={5}
									display={"column"}
									resourcePropName={"argument"}
									emptyListComponent={null}
								>
									<Argument
										groupType={"Proposal"}
										displayAsReply
										nestingLevel={1}
										groupName={title.translatedContent}
										positions={[]}
										maxNestingLevel={maxNestingLevel}
										disabled={repliesDisabled}
										deleteListId={repliesListId}
										enableEdition={enableEdition}
										argumentReplies={repliesThread}
									/>
								</VotePaginatedList>
							</div>
						)}
					</div>
				)}
			</ProposalWithReplies>
		</HashScroll>
	);
};
