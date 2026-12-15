import { useAuth } from "@logora/debate/auth/use_auth";
import { useConfig } from "@logora/debate/data/config_provider";
import { useDataProvider } from "@logora/debate/data/data_provider";
import { useModal } from "@logora/debate/dialog/modal";
import { useToast } from "@logora/debate/dialog/toast_provider";
import { useFormValidation } from "@logora/debate/forms/use_form_validation";
import {
	useAuthRequired,
	useSubscriptionRequired,
} from "@logora/debate/hooks/use_auth_required";
import { useResponsive } from "@logora/debate/hooks/use_responsive";
import { Icon } from "@logora/debate/icons/icon";
import { useInput } from "@logora/debate/input/input_provider";
import { TextEditor } from "@logora/debate/input/text_editor";
import { TogglePosition } from "@logora/debate/input/toggle_position";
import { useScrollToEditor } from "@logora/debate/input/use_scroll_to_editor";
import { useList } from "@logora/debate/list/list_provider";
import { AuthorBox } from "@logora/debate/user/author_box";
import { Avatar } from "@logora/debate/user/avatar";
import { useSessionStorageState } from "@logora/debate/hooks/use_session_storage_state";
import { storePendingReply } from "@logora/debate/util/pending_reply";
import React, { useState, useEffect, useRef, lazy, Suspense } from "react";
import { FormattedMessage } from "react-intl";
import { useIntl } from "react-intl";
import { useLocation } from "react-router";
const SideModal = lazy(() => import("@logora/debate/modal/side_modal").then(m => ({ default: m.SideModal })));
import cx from "classnames";
import styles from "./ArgumentInput.module.scss";

const SUBMISSION_TIMEOUT_MS = 20000;

export const ArgumentInput = ({
	argumentListId,
	avatarSize = 48,
	disabled = false,
	positions = [],
	disabledPositions = [],
	groupId,
	groupName,
	groupType,
	hideSourceAction = false,
	isReply = false,
	onSubmit,
	onUpdate,
	parentId,
	ancestorIds = [],
	placeholder,
	positionId,
	focusOnInit = false,
	activeOnInit = false,
	userGuideUrl,
	hideUserGuideLink = false,
	hideCharCount = false,
	disableAutoActivate = false,
	autoFocus = false,
}) => {
	const intl = useIntl();
	const api = useDataProvider();
	const list = useList();
	const config = useConfig();
	const {
		focus,
		setFocus,
		inputContent,
		setInputContent,
		setInputRichContent,
	} = useInput();
	const { isLoggedIn, currentUser } = useAuth();
	const { errors, validate } = useFormValidation();
	const { isMobile } = useResponsive();
	const location = useLocation();
	const inputForm = useRef(null);
	const scrollToEditor = useScrollToEditor(inputForm);
	const [sources, setSources] = useState([]);
	const [argumentContent, setArgumentContent] = useState("");
	const [argumentRichContent, setArgumentRichContent] = useState(null);
	const [userPositionId, setUserPositionId] = useState(null);
	const [argumentId, setArgumentId] = useState(null);
	const [flash, setFlash] = useState(false);
	const [inputActivation, setInputActivation] = useState(false);
	const [editElement, setEditElement] = useState({});
	const [shouldAutoFocus, setShouldAutoFocus] = useState(false);
	const [resetSignal, setResetSignal] = useState(0);
	const submittingRef = useRef(false);
	const [submitting, setSubmitting] = useState(false);
	const [savedArgument, setSavedArgument] = useSessionStorageState(
		"userSide",
		{},
	);
	const subscriptionRequired = useSubscriptionRequired();
	const [inputDisabledForVisitors, setInputDisabledForVisitors] = useState(
		(!isLoggedIn && config?.actions?.disableInputForVisitor) ||
			subscriptionRequired,
	);
	const requireAuthentication = useAuthRequired();
	const { showModal } = useModal();
	const { toast } = useToast() || {};
	const urlParams = new URLSearchParams(
		typeof window !== "undefined" ? window.location.search : location.search,
	);
	const draftUid = parentId
		? `Reply${groupId}_${parentId}`
		: `Argument${groupId}`;

	useEffect(() => {
		setInputDisabledForVisitors(
			(!isLoggedIn && config?.actions?.disableInputForVisitor) ||
				subscriptionRequired,
		);
	}, [isLoggedIn, config, subscriptionRequired]);
	// Checks if the user has the role of editor or moderator
	const isEditorOrModerator =
		currentUser?.role === "editor" || currentUser?.role === "moderator";
	const userIsBanned = currentUser?.moderation_status === "banned";

	useEffect(() => {
		let positionIdParam = null;
		if (typeof window !== "undefined") {
			positionIdParam = urlParams.get("positionId");
		}

		if (
			positionId &&
			positionId != positions[2]?.id &&
			positions?.find((pos) => pos.id === positionId)
		) {
			setUserPositionId(positionId);
		} else if (positionIdParam && positionIdParam != positions[2]?.id) {
			setUserPositionId(positionIdParam);
		} else {
			if (
				savedArgument &&
				savedArgument.groupId == groupId &&
				savedArgument.positionId != positions[2]?.id
			) {
				setUserPositionId(savedArgument.positionId);
			}
		}
	}, [positionId]);

	useEffect(() => {
		if (autoFocus) {
			setShouldAutoFocus(true);
		}
	}, [autoFocus]);

	useEffect(() => {
		if (activeOnInit) {
			handleTextEditorActivation();
			setShouldAutoFocus(true);
		}
	}, [activeOnInit]);

	useEffect(() => {
		if (typeof window !== "undefined") {
			const initFocus = focusOnInit || urlParams.get("initArgument");
			if (initFocus === true || initFocus === "true") {
				setShouldAutoFocus(true);
				scrollToEditor();
				flashEditor();
			}
		}
	}, []);

	useEffect(() => {
		if (focus && !isReply) {
			scrollToEditor();
			setFocus(false);
		}
	}, [focus]);

	useEffect(() => {
		if (inputContent?.id && !isReply) {
			setEditArgument(inputContent);
			setFocus(true);
		}
	}, [inputContent]);

	const setEditArgument = (eElement) => {
		setEditElement(eElement);
		setInputActivation(true);
		setSources(eElement.sources);
		setArgumentContent(eElement.content);
		setArgumentRichContent(eElement.rich_content);
		setArgumentId(eElement.id);
		scrollToEditor();
		setUserPositionId(eElement.position?.id);
		const rawContent = JSON.parse(eElement.rich_content);
		if (rawContent.hasOwnProperty("root")) {
			setInputRichContent(eElement.rich_content);
		} else {
			setInputContent(eElement.content);
		}
	};

	const clearLocalDraft = () => {
		if (typeof window === "undefined") return;
		try {
			window.localStorage.removeItem(`TextEditor:content_${draftUid}`);
		} catch (e) {}
	};

	const resetInputs = () => {
		setArgumentContent("");
		setArgumentRichContent(null);
		setEditElement({});
		setArgumentId(null);
		setSources([]);
		setResetSignal((previous) => previous + 1);
		setInputContent(null);
	};

	const submissionErrors = {
		create: {
			id: "alert.argument_create_error",
			defaultMessage: "Your contribution could not be sent. Please try again.",
		},
		update: {
			id: "alert.argument_modify_error",
			defaultMessage: "Your contribution could not be saved. Please try again.",
		},
		rateLimited: {
			id: "alert.argument_rate_limited",
			defaultMessage: "Your contribution could not be sent. Please try again in a few moments.",
		},
	};

	const notifySubmissionError = (kind, error) => {
		if (error) {
			console.error("[ArgumentInput] submission failed", error);
		}
		const { id, defaultMessage } =
			submissionErrors[error?.response?.status === 429 ? "rateLimited" : kind];
		toast?.(intl.formatMessage({ id, defaultMessage }), { type: "error" });
	};

	const sendRequest = async (request) => {
		submittingRef.current = true;
		setSubmitting(true);
		try {
			return await request();
		} finally {
			submittingRef.current = false;
			setSubmitting(false);
		}
	};

	const handleChooseSide = (positionId) => {
		setUserPositionId(positionId);
		submitArgument(positionId);
	};

	const showSideModal = () => {
		showModal(
			<Suspense fallback={null}>
				<SideModal
					modalTitle={intl.formatMessage({
						id: "modal.side_modal.modal_title",
						defaultMessage: "Choose your side",
					})}
					onChooseSide={handleChooseSide}
					positions={positions}
					title={groupName}
					disabledPositions={!isReply && disabledPositions}
					isNeutral={
						savedArgument &&
						savedArgument.groupId == groupId &&
						savedArgument.positionId === positions[2]?.id
					}
				/>
			</Suspense>,
		);
	};

	const handleFormSubmit = () => {
		if (isLoggedIn && !subscriptionRequired) {
			if (argumentId) {
				updateArgument();
			} else {
				if (
					!positions ||
					positions?.length === 0 ||
					(!disabledPositions?.find((pos) => pos?.id === userPositionId) &&
						userPositionId) ||
					(isEditorOrModerator && isReply)
				) {
					submitArgument(isReply && isEditorOrModerator && positions[0]?.id);
				} else {
					showSideModal();
				}
			}
		} else {
			if (parentId && !isLoggedIn) {
				storePendingReply({ groupId, parentId, ancestorIds });
			}
			requireAuthentication({ loginAction: "argument" });
		}
	};

	const handleChange = (content, richContent) => {
		if (inputDisabledForVisitors) {
			requireAuthentication({ loginAction: "argument" });
		} else {
			setArgumentContent(content);
			setArgumentRichContent(richContent);
			validate({ content: content }, [{ content: ["url", null] }]);
		}
	};

	const handleSourcesChange = (newSource) => {
		setSources(newSource);
	};

	const argumentValidationRules = [
		{ content: ["length", 3] },
		{ content: ["required", null] },
		{ content: ["url", null] },
		...(!positions || positions?.length === 0
			? []
			: [{ position_id: ["required", null] }]),
	];

	const submitArgument = (position) => {
		if (submittingRef.current) {
			return;
		}

		const userPosition = position ? position : userPositionId;
		const data = {
			content: argumentContent,
			rich_content: argumentRichContent,
			group_id: groupId,
			...(groupType && { group_type: groupType }),
			...(userPosition && { position_id: userPosition }),
			is_reply: Boolean(parentId),
			message_id: parentId || null,
			source_ids: sources?.map((source) => source.id),
		};

		if (validate(data, argumentValidationRules)) {
			if (
				userPosition &&
				positions &&
				positions.map((position) => position.id).includes(userPosition)
			) {
				const argumentToSave = {
					groupId: groupId,
					positionId: userPosition,
				};
				setSavedArgument(argumentToSave);
			}
			sendRequest(() =>
				api.create("messages", data, {}, true, {
					timeout: SUBMISSION_TIMEOUT_MS,
				}),
			).then((response) => {
				if (response?.data?.success) {
					clearLocalDraft();
					if (parentId) {
						onSubmit(response.data.data.resource);
						toast(
							intl.formatMessage({
								id: "alert.argument_create",
								defaultMessage: "Your contribution has been sent !",
							}),
							{
								type: "success",
								points: intl.formatMessage({
									id: "alert.reply_gain",
									defaultMessage: " ",
								}),
							},
						);
					} else {
						const argument = response.data.data.resource;
						let listId = argumentListId;
						if (userPosition && !isMobile) {
							listId = `argumentList${argument.position.id}`;
						}
						onSubmit?.(
							argumentContent,
							positions.find((pos) => pos.id === userPosition) || null,
						);
						list.add(listId, [argument]);
						toast(
							intl.formatMessage({
								id: "alert.argument_create",
								defaultMessage: "Your contribution has been sent !",
							}),
							{
								type: "success",
								points: intl.formatMessage({
									id: "alert.argument_create_gain",
									defaultMessage: "Up to 10 eloquence points",
								}),
								category: "ARGUMENT",
								contentKey:
									currentUser.messages_count === 2
										? "alert.third_argument"
										: "alert.first_argument",
							},
						);
					}
					if (typeof window !== "undefined") {
						window.dispatchEvent(
							new CustomEvent("logora:user_content:created", {
								detail: {
									content: response.data.data?.resource,
								},
							}),
						);
					}
					resetInputs();
				} else {
					notifySubmissionError("create");
				}
			}, (error) => notifySubmissionError("create", error));
		}
	};

	const updateArgument = () => {
		if (submittingRef.current) {
			return;
		}

		const data = {
			content: argumentContent,
			rich_content: argumentRichContent,
			source_ids: sources?.map((source) => source.id),
			...(userPositionId && { position_id: userPositionId }),
		};

		if (validate(data, argumentValidationRules)) {
			sendRequest(() =>
				api.update("messages", argumentId, data, {}, true, {
					timeout: SUBMISSION_TIMEOUT_MS,
				}),
			).then(
				(response) => {
					if (response?.data?.success) {
						const argument = response.data.data.resource;
						let listId = argumentListId;
						if (editElement?.is_reply || isReply) {
							const replyListId =
								editElement?.message_id || editElement?.reply_to_id || parentId;
							if (replyListId) {
								listId = `argument_${replyListId}_reply_list`;
							}
						} else if (userPositionId && !isMobile) {
							listId = `argumentList${argument.position?.id}`;
						}
						if (
							!editElement?.is_reply &&
							editElement?.position?.id != argument.position?.id &&
							!isMobile
						) {
							const oldListId = `argumentList${editElement.position.id}`;
							const newListId = `argumentList${argument.position.id}`;
							list.remove(oldListId, [argument]);
							list.add(newListId, [argument]);
						} else {
							list.update(listId, [argument]);
						}
						if (onUpdate) {
							onUpdate(argument);
						}
						toast(intl.formatMessage({ id: "alert.argument_modify" }), {
							type: "success",
						});
						resetInputs();
					} else {
						notifySubmissionError("update");
					}
				},
				(error) => notifySubmissionError("update", error),
			);
		}
	};

	const flashEditor = () => {
		if (!flash) {
			setFlash(true);
			const timer = setTimeout(() => {
				setFlash(false);
			}, 2000);
			return () => clearTimeout(timer);
		}
	};

	const handleTextEditorActivation = () => {
		if (inputDisabledForVisitors) {
			requireAuthentication({ loginAction: "argument" });
		} else {
			setInputActivation(true);
		}
	};

	const displayArgumentLimitWarning = () => {
		const disabledPosition = disabledPositions.find(
			(pos) => pos.id === userPositionId,
		);
		if (disabledPosition) {
			return intl.formatMessage(
				{
					id: "info.argument_side_limit",
					defaultMessage:
						"You have reached the argument limit (10) for position {position}.",
				},
				{ position: disabledPosition.name },
			);
		}
	};

	return (
		<div className={styles.inputContainer}>
			{disabled && (
				<div className={styles.disabledInputMask}>
					{userIsBanned
						? intl.formatMessage({
								id: "input.argument_input.user_banned",
								defaultMessage: "You are banned from the debate space.",
							})
						: intl.formatMessage({
								id: "info.debate_is_inactive",
								defaultMessage: "Debate is closed",
							})}
				</div>
			)}
			<div
				className={cx(styles.argumentInput, {
					[styles.flash]: flash,
					[styles.replyInputContainer]: isReply,
				})}
			>
				<div data-tid={"action_add_argument"} ref={inputForm}>
					<div className={styles.argumentInputBox}>
						{positions.length > 0 &&
							isLoggedIn &&
							(!isReply || !isEditorOrModerator) && (
								<div className={styles.userPosition}>
									<div>
										{intl.formatMessage({
											id: "input.position",
											defaultMessage: "Your position",
										})}
									</div>
									<TogglePosition
										activeLabel={
											userPositionId === positions[0].id
												? 0
												: userPositionId === positions[1].id
													? 1
													: null
										}
										firstLabel={positions[0]}
										secondLabel={positions[1]}
										onChange={(label) => setUserPositionId(positions[label].id)}
									/>
								</div>
							)}
						<div
							className={cx(styles.argumentTextInputBox, {
								[styles.argumentTextInputBoxisTablet]: !isMobile,
								[styles.replyEditorRow]: isReply,
							})}
						>
							<div
								className={cx(styles.argumentAuthorContainer, {
									[styles.argumentAuthorContainerMobile]: isMobile,
									[styles.argumentAuthorContainerActivated]:
										(!isMobile && inputActivation) || isReply,
								})}
							>
								{(!isMobile && inputActivation) || isReply ? (
									<Avatar
										avatarUrl={currentUser.image_url}
										userName={currentUser.full_name}
										size={avatarSize}
									/>
								) : (
									<AuthorBox
										fullName={
											currentUser?.full_name ||
											intl.formatMessage({ id: "default_author.full_name" })
										}
										avatarUrl={currentUser?.image_url}
										points={currentUser?.points || 0}
										slug={currentUser?.hash_id}
									/>
								)}
							</div>
							<div
								onClick={handleTextEditorActivation}
								data-testid="argument-input"
								className={cx(styles.textEditorBox, {
									[styles.replyTextEditorBox]: isReply,
								})}
							>
								<TextEditor
									handleChange={(value, rawValue) => {
										handleChange(value, rawValue);
									}}
									handleSourcesChange={(sources) => {
										handleSourcesChange(sources);
									}}
									placeholder={placeholder}
									aria-label={intl.formatMessage({
										id: "input.argument_input.aria_label",
										defaultMessage: "Message input field",
									})}
									onSubmit={handleFormSubmit}
									sources={sources}
									hideSourceAction={
										hideSourceAction || inputDisabledForVisitors
									}
									uid={draftUid}
									onActivation={handleTextEditorActivation}
									showStylesControls={inputActivation}
									disabled={
										disabled || inputDisabledForVisitors || userIsBanned
									}
									maxLength={
										inputDisabledForVisitors
											? false
											: config?.actions?.argumentMaxLength
									}
									disableRichText={
										config?.actions?.disableRichText || inputDisabledForVisitors
									}
									shortBar={isReply}
									isReply={isReply}
									resetSignal={resetSignal}
									hideSubmit={inputDisabledForVisitors}
									allowedDomains={config?.allowed_sources}
									active={activeOnInit}
									autoFocus={shouldAutoFocus}
									hideCharCount={hideCharCount}
									disableAutoActivate={disableAutoActivate}
									submitting={submitting}
								/>
								{errors?.content && (
									<div className={styles.argumentInputWarning}>
										{errors &&
											Object.values(errors).map((e, index) => (
												<div key={index}>{e}</div>
											))}
									</div>
								)}
								{inputActivation &&
									disabledPositions?.find(
										(pos) => pos.id === userPositionId,
									) && (
										<div
											className={cx(
												styles.argumentInputWarning,
												styles.disabledPositionWarning,
											)}
										>
											<Icon
												name="announcement"
												className={styles.warningIcon}
												height={20}
												width={20}
											/>
											<div className={styles.argumentInputWarningText}>
												{displayArgumentLimitWarning()}
											</div>
										</div>
									)}
								{inputActivation && userGuideUrl && !hideUserGuideLink && (
									<div className={styles.guideMessage}>
										<FormattedMessage
											id="alert.guide_message"
											defaultMessage={
												"Contributions must comply with our {userCharter}."
											}
											values={{
												userCharter: (
													<a
														className={styles.guideMessage}
														href={userGuideUrl}
														target="_blank"
														rel="noreferrer"
													>
														<FormattedMessage
															id="alert.user_charter"
															defaultMessage="user charter"
														/>
													</a>
												),
											}}
										/>
									</div>
								)}
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
};
