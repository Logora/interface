import { Button } from "@logora/debate/action/button";
import { useAuth } from "@logora/debate/auth/use_auth";
import { useConfig } from "@logora/debate/data/config_provider";
import { useDataProvider } from "@logora/debate/data/data_provider";
import { Icon } from "@logora/debate/icons/icon";
import { useList } from "@logora/debate/list/list_provider";
import { VotePaginatedList } from "@logora/debate/list/paginated_list";
import { UserContentSkeleton } from "@logora/debate/skeleton/user_content_skeleton";
import { SourceListItem } from "@logora/debate/source/source_list_item";
import { ReadMore } from "@logora/debate/text/read_more";
import { HashScroll } from "@logora/debate/tools/hash_scroll";
import { buildShareUrl } from "@logora/debate/tools/share_url";
import { useTranslatedContent } from "@logora/debate/translation/translated_content";
import { TranslationButton } from "@logora/debate/translation/translation_button";
import {
	clearPendingReply,
	readPendingReply,
} from "@logora/debate/util/pending_reply";
import { ContentFooter } from "@logora/debate/user_content/content_footer";
import { ContentHeader } from "@logora/debate/user_content/content_header";
import { UpDownVoteBox } from "@logora/debate/vote/up_down_vote_box";
import { VoteButton } from "@logora/debate/vote/vote_button";
import cx from "classnames";
import React, {
	Suspense,
	lazy,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { useIntl } from "react-intl";
import styles from "./Argument.module.scss";
import { ReplyFooter } from "./ReplyFooter";
import { useRichContent } from "./useRichContent";
const ArgumentInput = lazy(() => import("@logora/debate/input/argument_input").then(m => ({ default: m.ArgumentInput })));
const normalizeNbsp = (value) => value?.replace(/&nbsp;/g, "\u00A0");

export const Argument = ({
	argument,
	argumentReplies,
	nestingLevel = 0,
	maxNestingLevel = 2,
	groupType,
	groupName,
	positions = [],
	disableLinks = false,
	parentArgument,
	flashParent,
	expandable,
	disabled = false,
	hideFooter = false,
	hideReplies,
	vote,
	fixedContentHeight = false,
	enableEdition = true,
	enableDeletion = true,
	deleteListId,
	showModerationFeedback,
	lineCount = 5,
	replyRedirectUrl,
	hideContent = false,
	ancestorIds = [],
	displayAsReply = false,
}) => {
	const intl = useIntl();
	const { isLoggedIn, currentUser } = useAuth();
	const userIsBanned = currentUser?.moderation_status === "banned";
	const config = useConfig();
	const list = useList();
	const api = useDataProvider();

	const [expandReplies, setExpandReplies] = useState(false);
	const [flash, setFlash] = useState(false);
	const [showReplyInput, setShowReplyInput] = useState(false);
	const [reopenPendingReply, setReopenPendingReply] = useState(false);
	const richContent = useRichContent(argument);
	const [extraReplies, setExtraReplies] = useState();
	const pendingReplyIdRef = useRef(null);
	const pendingRepliesLoadedRef = useRef(false);
	const content = useTranslatedContent(
		argument.content,
		argument.language,
		"content",
		argument.translation_entries,
	);
	const position = useTranslatedContent(
		argument.position?.name,
		argument.position?.language,
		"name",
		argument.position?.translation_entries,
	);
	const componentId = `argument_${argument.id}`;
	const positionIndex =
		argument.position &&
		positions?.map((e) => e.id).indexOf(argument.position.id) + 1;
	const isReply = argument.is_reply === true || displayAsReply;
	const isProposalReply =
		groupType === "Proposal" && (isReply || nestingLevel > 0);

	useEffect(() => {
		if (argumentReplies !== undefined) {
			displayRepliesThread();
		}
	}, [argumentReplies]);

	const loadPendingReply = (replyId) => {
		if (!replyId) {
			return;
		}
		api.getOne("messages", replyId)
			.then((response) => {
				const reply = response?.data?.data?.resource;
				if (!reply) {
					return;
				}
				setExtraReplies((prev) =>
					prev?.some((r) => String(r.id) === String(reply.id))
						? prev
						: [...(prev || []), reply],
				);
				setExpandReplies(true);
			})
			.catch(() => {});
	};

	const handleRepliesLoad = (replies) => {
		const pendingReplyId = pendingReplyIdRef.current;
		if (!pendingReplyId || pendingRepliesLoadedRef.current) {
			return;
		}
		pendingRepliesLoadedRef.current = true;
		if (
			!replies?.some((reply) => String(reply.id) === String(pendingReplyId))
		) {
			loadPendingReply(pendingReplyId);
		}
	};

	useEffect(() => {
		if (!isLoggedIn) {
			return;
		}
		const pending = readPendingReply();
		if (!pending || String(pending.groupId) !== String(argument.group_id)) {
			return;
		}
		const chain = (pending.ancestorIds || []).map(String);
		const position = chain.indexOf(String(argument.id));
		if (position >= 0) {
			setExpandReplies(true);
			pendingReplyIdRef.current = chain[position + 1] || null;
		}
		if (String(pending.parentId) !== String(argument.id)) {
			return;
		}
		setExpandReplies(true);
		setShowReplyInput(true);
		setReopenPendingReply(true);
		clearPendingReply();
	}, [isLoggedIn]);

	const scrollToArgument = (argumentId) => {
		const currentArgumentId = componentId;
		if (currentArgumentId === argumentId) {
			const argumentElement = document.getElementById(argumentId);
			if (argumentElement) {
				argumentElement.scrollIntoView({ behavior: "smooth" });
			}
			setFlash(true);
		}
	};

	const toggleReplyInput = () => {
		setShowReplyInput((showReplyInput) => !showReplyInput);
	};

	const toggleReplies = () => {
		setExpandReplies((expandReplies) => !expandReplies);
		setExtraReplies([]);
	};

	const transformReplies = (reply) => {
		if (extraReplies?.find((r) => r.id === reply.id)) {
			return;
		}
		return reply;
	};

	const displaySource = useCallback((source, index) => {
		return (
			<SourceListItem
				key={index}
				publisher={source.publisher}
				url={source.source_url}
				title={source.title}
				index={index}
			/>
		);
	}, []);

	const displayRepliesThread = () => {
		if (argumentReplies && Array.isArray(argumentReplies)) {
			const filteredReplies = argumentReplies.filter(
				(reply) => reply.reply_to_id === argument.id,
			);
			if (filteredReplies.length > 0) {
				setExtraReplies(filteredReplies);
				setExpandReplies(true);
			}
		}
	};

	const displayReply = (reply = null) => {
		return (
			<ArgumentContainer
				{...(reply ? { argument: reply } : {})}
				nestingLevel={nestingLevel + 1}
				maxNestingLevel={maxNestingLevel}
				disabled={disabled}
				groupName={groupName}
				groupType={groupType}
				positions={positions}
				argumentReplies={argumentReplies}
				parentArgument={argument}
				flashParent={(argumentId) => scrollToArgument(`argument_${argumentId}`)}
				ancestorIds={[...ancestorIds, argument.id]}
			/>
		);
	};

	return (
		<HashScroll elementId={componentId} onScroll={() => setFlash(true)}>
			<div
				className={cx(
					styles.argument,
					{
						[styles.flash]: flash,
						[styles.argumentReply]: isReply,
						[styles.proposalReply]: isProposalReply,
					},
					styles[`level-${nestingLevel}`],
					styles[
					`position-${!(argument.author?.role === "editor" || argument.author?.role === "moderator") && positionIndex}`
					],
				)}
				id={componentId}
			>
				{!argument.is_removed && (
					<ContentHeader
						selectedContent={argument.is_selected}
						author={argument.author}
						tag={
							(argument.author.role === "editor" ||
								argument.author.role === "moderator") &&
								argument.is_reply
								? null
								: position.translatedContent
						}
						date={argument.created_at}
						tagClassName={styles[`headerPosition-${positionIndex}`]}
						disableLinks={disableLinks}
						isDeleted={argument.is_deleted}
						showModerationFeedback={
							showModerationFeedback ??
							(argument.status === "rejected" &&
								config.moderation?.showFeedback === true)
						}
						moderationReason={argument.moderation_entry?.moderation_reason}
						moderationNotes={argument.moderation_entry?.moderator_notes}
						moderationPolicyUrl={config.provider?.userGuideUrl}
					/>
				)}
				{argument.is_removed ? (
					<div className={styles.argumentDeletedBody}>
						{intl.formatMessage({
							id: "argument.argument.removed_by_moderation",
							defaultMessage: "This post was removed by moderation.",
						})}
					</div>
				) : argument.is_deleted ? (
					<div className={styles.argumentDeletedBody}>
						{intl.formatMessage({
							id: "info.deleted_by_user",
							defaultMessage: "Content deleted by the user",
						})}
					</div>
				) : hideContent ? (
					<div className={styles.argumentDeletedBody}>
						{intl.formatMessage({
							id: "argument.argument.content_deleted",
							defaultMessage: "This content has been removed.",
						})}
					</div>
				) : (
					<>
						<div
							className={cx(styles.argumentBody, {
								[styles.fixedHeight]:
									config?.layout?.showAllArgumentInEmbed !== true
										? fixedContentHeight
										: false,
							})}
						>
							{argument.is_reply && parentArgument && (
								<div
									className={styles.replyTo}
									onClick={() => flashParent(parentArgument.id)}
								>
									{intl.formatMessage({
										id: "info.replying_to",
										defaultMessage: "Replying to",
									})}
									<span className={styles.replyingTo}>
										{parentArgument.is_deleted || parentArgument.is_removed
											? intl.formatMessage({
												id: "info.deleted",
												defaultMessage: "Deleted",
											})
											: parentArgument.author.full_name}
										<Icon name="chat" height={16} />
									</span>
								</div>
							)}

							<ReadMore
								content={
									<>
										{argument.is_edited && (
											<div className={styles.edited}>
												{intl.formatMessage({
													id: "argument.argument.updated",
													defaultMessage: "Updated argument",
												})}
											</div>
										)}

										{richContent && !content.isTranslated ? (
											<div
												className={styles.argumentContent}
												dangerouslySetInnerHTML={{ __html: normalizeNbsp(richContent) }}
											/>
										) : (
											<div className={styles.argumentContent}>
												{normalizeNbsp(content.translatedContent)}
											</div>
										)}

										{content.isTranslated && (
											<TranslationButton
												language={argument.language}
												callback={() => content.toggleContent()}
											/>
										)}
									</>
								}
								lineCount={
									config?.layout?.showAllArgumentInEmbed !== true
										? lineCount
										: undefined
								}
								readMoreText={intl.formatMessage({
									id: "action.read_more",
									defaultMessage: "Read more",
								})}
								readLessText={intl.formatMessage({
									id: "action.read_less",
									defaultMessage: "Read less",
								})}
								expandable={
									config?.layout?.showAllArgumentInEmbed !== true
										? expandable
										: false
								}
								readMoreClassName={
									argument.is_reply ? styles.replyStyle : styles.argumentStyle
								}
							/>
						</div>

						{argument.sources?.length > 0 && (
							<div className={styles.argumentSourcesList}>
								{argument.sources.map(displaySource)}
							</div>
						)}
					</>
				)}

				{!hideFooter && !argument.is_deleted && !argument.is_removed && (
					<ContentFooter
						resource={argument}
						disabled={
							disabled ||
							argument.status === "rejected" ||
							argument.status === "pending" ||
							(!isLoggedIn &&
								config?.actions?.disableInputForVisitor === true) ||
							userIsBanned
						}
						disableEdition={
							argument.status === "rejected" ||
							(!isLoggedIn &&
								config?.actions?.disableInputForVisitor === true) ||
							userIsBanned
						}
						reportType={"Message"}
						softDelete={config.actions?.softDelete}
						deleteType={"messages"}
						deleteListId={deleteListId}
						enableReply={
							nestingLevel <= maxNestingLevel ||
							currentUser.role === "editor" ||
							currentUser.role === "moderator"
						}
						handleReplyTo={toggleReplyInput}
						replyRedirectUrl={replyRedirectUrl}
						shareUrl={buildShareUrl(config, "a", argument.id)}
						shareTitle={intl.formatMessage({
							id: "share.argument.title",
							defaultMessage: "Share a debate",
						})}
						shareText={intl.formatMessage({
							id: "share.argument.text",
							defaultMessage: "This argument may interest you",
						})}
						shareCode={`<iframe src="https://cdn.logora.com/embed.html?shortname=${config.shortname}&id=${argument.id}&resource=argument" frameborder="0" width="100%" height="275px" scrolling="no"></iframe>`}
						showShareCode={config?.actions?.hideCodeShare !== true}
						showShareText
						showShareButton={config?.actions?.hideShareButton !== true}
						enableReport={!(argument.score === 100 && argument.manual_score)}
						enableEdition={enableEdition}
						enableDeletion={enableDeletion}
						compact={isProposalReply}
					>
						{groupType === "Proposal" ? (
							<UpDownVoteBox
								voteableType={"Message"}
								voteableId={argument.id}
								totalUpvote={argument.total_upvotes}
								totalDownvote={argument.total_downvotes}
								disabled={
									argument.status === "rejected" ||
									currentUser?.id === argument?.author?.id ||
									userIsBanned
								}
								hideDownvotes={config?.actions?.hideDownvotes}
							/>
						) : (
							<VoteButton
								voteableType={"Message"}
								voteableId={argument.id}
								totalUpvote={argument.upvotes}
								totalDownvote={0}
								activeClassName={styles[`voteButtonPosition-${positionIndex}`]}
								disabled={
									argument.status === "rejected" ||
									currentUser?.id === argument?.author?.id ||
									userIsBanned
								}
							/>
						)}
					</ContentFooter>
				)}
				{!hideFooter && !hideReplies && (
					<ReplyFooter
						numberReplies={argument.number_replies}
						repliesAuthors={argument.replies_authors}
						expandReplies={expandReplies}
						onToggleReplies={toggleReplies}
						isReply={argument.is_reply}
					/>
				)}
			</div>
			{!hideReplies && (
				<>
					{showReplyInput && (
						<Suspense fallback={null}>
							<ArgumentInput
								key={`Reply${argument.id}`}
								groupId={argument.group_id}
								groupType={groupType}
								groupName={groupName}
								positions={positions}
								parentId={argument.id}
								ancestorIds={[...ancestorIds, argument.id]}
								positionId={vote?.position_id}
								disabled={disabled}
								hideSourceAction={config?.actions?.disableUserSources || false}
								onSubmit={(reply) => {
									const replyListId = `argument_${argument.id}_reply_list`;
									list.add(replyListId, [reply]);
									toggleReplyInput();
									setExpandReplies(true);
								}}
								onUpdate={(updatedReply) => {
									setExtraReplies((prev) =>
										prev?.map((r) =>
											r.id === updatedReply.id
												? { ...r, ...updatedReply }
												: r,
										),
									);
								}}
								isReply
								autoFocus
								focusOnInit={reopenPendingReply}
								avatarSize={40}
								placeholder={intl.formatMessage({
									id: "input.reply_input.your_answer",
									defaultMessage: "Your answer",
								})}
								userGuideUrl={config?.provider?.userGuideUrl}
								hideUserGuideLink={config?.provider?.hideUserGuideLink}
							/>
						</Suspense>
					)}
					{extraReplies?.length > 0 && expandReplies && (
						<div
							className={cx(styles.repliesList, {
								[styles.proposalRepliesList]: groupType === "Proposal",
							})}
						>
							{extraReplies.map((r) => displayReply(r))}
						</div>
					)}
					{expandReplies && (
						<div
							className={cx(styles.repliesList, {
								[styles.proposalRepliesList]: groupType === "Proposal",
							})}
						>
							<VotePaginatedList
								voteableType={"Message"}
								currentListId={`argument_${argument.id}_reply_list`}
								loadingComponent={<UserContentSkeleton />}
								resource={"messages"}
								sort={"+created_at"}
								filters={{
									message_id: argument.id,
									is_reply: true,
									status: "accepted",
								}}
								perPage={5}
								display={"column"}
								resourcePropName={"argument"}
								emptyListComponent={<></>}
								onElementsLoad={handleRepliesLoad}
								transformData={(reply) => transformReplies(reply)}
							>
								{displayReply(argument)}
							</VotePaginatedList>
						</div>
					)}
				{extraReplies?.length > 0 && !expandReplies && (
						<div
							className={cx(styles.repliesList, {
								[styles.proposalRepliesList]: groupType === "Proposal",
							})}
						>
							{argument.number_replies > 1 && (
								<div className={styles.readMoreLink}>
									<Button
										role="link"
										rightIcon={
											<Icon name="lightArrow" height={10} width={10} />
										}
										handleClick={toggleReplies}
									>
										{intl.formatMessage({
											id: "argument.argument.see_more",
											defaultMessage: "See more",
										})}
									</Button>
								</div>
							)}
						</div>
					)}
				</>
			)}
		</HashScroll>
	);
};

export const ArgumentContainer = Argument;
