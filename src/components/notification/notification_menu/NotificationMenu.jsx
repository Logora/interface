import { useDataProvider } from "@logora/debate/data/data_provider";
import { PaginatedList } from "@logora/debate/list/paginated_list";
import { NotificationItem } from "@logora/debate/notification/notification_item";
import { StandardErrorBoundary } from "@logora/debate/error/standard_error_boundary";
import { UserContentSkeleton } from "@logora/debate/skeleton/user_content_skeleton";
import React, { useState } from "react";
import { useIntl } from "react-intl";
import styles from "./NotificationMenu.module.scss";

export const NotificationMenu = ({ notificationDefinitions = {} }) => {
	const intl = useIntl();
	const api = useDataProvider();
	const [readAll, setReadAll] = useState(false);

	const handleClick = () => {
		setReadAll(true);
		api.create("notifications/read/all", {}).then(() => {});
	};

	return (
		<>
			<div className={styles.notificationMenuHeader}>
				<div className={styles.notificationMenuHeaderText}>
					{intl.formatMessage({
						id: "header.notifications",
						defaultMessage: "Alerts",
					})}
				</div>
				<div
					id="read_all_notifications"
					data-tid={"action_read_all_notifications"}
					className={styles.readNotificationsButton}
					tabIndex="0"
					onClick={handleClick}
				>
					{intl.formatMessage({
						id: "notifications.read_all",
						defaultMessage: "Mark all as read",
					})}
				</div>
			</div>
			<div className={styles.notificationList}>
			<StandardErrorBoundary hideMessage>
				<PaginatedList
					currentListId={"notificationList"}
					loadingComponent={
						<div className={styles.loadingSkeleton}>
							<UserContentSkeleton numberLines={0} />
						</div>
					}
					resourcePropName="notification"
					resource={"notifications"}
					sort={"-created_at"}
					perPage={10}
					withToken={true}
					display={"column"}
					gap={"0px"}
				>
					<NotificationItem
						notificationDefinitions={notificationDefinitions}
						isRead={readAll}
					/>
				</PaginatedList>
			</StandardErrorBoundary>
		</div>
		</>
	);
};
