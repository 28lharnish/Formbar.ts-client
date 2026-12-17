import {
	Button,
	Col,
	Divider,
	Flex,
	Row,
	Space,
	Spin,
	Typography,
} from "antd";
const { Text, Title } = Typography;
import { socket } from "@utils/socket";
import { useClassData, useMobileDetect, useUserData } from "@/main";

type DefaultPoll = {
	id: number;
	prompt: string;
	answers: { answer: string; weight: number; color: string }[];
	weight?: number;
	blind: boolean;
	allowVoteChanges: boolean;
	excludedRespondents: any[];
	indeterminate: any[];
	allowTextResponses: boolean;
	allowMultipleResponses: boolean;
	blindUntilEnded: boolean;
	autoEndTimer: number | null;
	autoEndThreshold: number | null;
	divider?: boolean;
};

const defaultPolls: DefaultPoll[] = [
	{
		id: 1,
		prompt: "Thumbs?",
		answers: [
			{ answer: "Up", weight: 0.9, color: "#6aff6a" },
			{ answer: "Wiggle", weight: 1, color: "#70ffff" },
			{ answer: "Down", weight: 1.1, color: "#f93d3d" },
		],
		weight: 1,

		blind: false,
		allowVoteChanges: true,
		excludedRespondents: [],
		indeterminate: [],
		allowTextResponses: false,
		allowMultipleResponses: false,
		blindUntilEnded: false,
		autoEndTimer: null,
		autoEndThreshold: null,
	},
	{
		id: 2,
		prompt: "True or False",
		answers: [
			{ answer: "True", weight: 1, color: "#6aff6a" },
			{ answer: "False", weight: 1, color: "#f93d3d" },
		],
		weight: 1,

		blind: false,
		allowVoteChanges: true,
		excludedRespondents: [],
		indeterminate: [],
		allowTextResponses: false,
		allowMultipleResponses: false,
		blindUntilEnded: false,
		autoEndTimer: null,
		autoEndThreshold: null,
	},
	{
		id: 3,
		prompt: "Done/Ready?",
		answers: [{ answer: "Yes", weight: 1, color: "#6aff6a" }],

		blind: false,
		allowVoteChanges: true,
		excludedRespondents: [],
		indeterminate: [],
		allowTextResponses: false,
		allowMultipleResponses: false,
		blindUntilEnded: false,
		autoEndTimer: null,
		autoEndThreshold: null,
	},
	{
		id: 4,
		prompt: "Multiple Choice",
		answers: [
			{ answer: "A", weight: 1, color: "#f93d3d" },
			{ answer: "B", weight: 1, color: "#70ffff" },
			{ answer: "C", weight: 1, color: "#ffff5e" },
			{ answer: "D", weight: 1, color: "#6aff6a" },
		],

		blind: false,
		allowVoteChanges: true,
		excludedRespondents: [],
		indeterminate: [],
		allowTextResponses: false,
		allowMultipleResponses: false,
		blindUntilEnded: false,
		autoEndTimer: null,
		autoEndThreshold: null,
		divider: true,
	},
	{
		id: 5,
		prompt: "Describe a...",
		answers: [{ answer: "Submit", weight: 1, color: "#6aff6a" }],

		blind: false,
		allowVoteChanges: false,
		excludedRespondents: [],
		indeterminate: [],
		allowTextResponses: true,
		allowMultipleResponses: false,
		blindUntilEnded: false,
		autoEndTimer: null,
		autoEndThreshold: null,
		divider: true
	}
];

import { useTheme } from "@/main";
import { Fragment, useEffect, useState } from "react";

import { getClassPollTemplates, getPolls } from "@api/classApi";
import { currentUserHasScope } from "@utils/scopeUtils";
import {
	millisecondsToSeconds,
	secondsToMilliseconds,
} from "@utils/GlobalFunctions";
import { useGlobalMessage } from "../providers/GlobalMessageProvider";
import { messageTemplates } from "@utils/messageTemplates";
import CustomPagination from "@components/CustomPagination";
import { IonIcon } from "@ionic/react";
import *  as IonIcons from "ionicons/icons"

export default function PollsMenu({
	onLoadPollIntoEditor,
}: {
	onLoadPollIntoEditor: (poll: {
		prompt: string;
		promptMD: string;
		answers: {
			answer: string;
			weight: number;
			color: string;
			isCorrect: boolean;
		}[];
		allowVoteChanges: boolean;
		allowTextResponses: boolean;
		blind: boolean;
		blindUntilEnded: boolean;
		autoEndTimer: number | null;
		autoEndThreshold: number | null;
		allowMultipleResponses: boolean;
	}) => void;
}) {
	const { userData } = useUserData();
	const { classData } = useClassData();
	const { isDark } = useTheme();
	const isMobile = useMobileDetect();

	// Kept local instead of shared with the Dashboard. Student ids and poll ids
	// overlap, so a shared id opened poll modals inside this hidden tab, and a
	// modal that opens while its tab is hidden crashes the dialog's focus handling.
	const [openModalId, setOpenModalId] = useState<string | null>(null);

	const [allowVoteChanges, setAllowVoteChanges] = useState<boolean>(false);
	const [allowTextResponses, setAllowTextResponses] =
		useState<boolean>(false);
	const [blind, setBlind] = useState<boolean>(false);
	const [blindUntilEnded, setBlindUntilEnded] = useState<boolean>(false);
	const [allowMultipleResponses, setAllowMultipleResponses] =
		useState<boolean>(false);
	const [autoEndTimer, setAutoEndTimer] = useState<number | null>(null);
	const [autoEndThreshold, setAutoEndThreshold] = useState<number | null>(
		null,
	);
	const [pollPrompt, setPollPrompt] = useState<string>("");
	const [pollAnswers, setPollAnswers] = useState<
		{ answer: string; weight: number; color: string }[]
	>([]);

	// Previous polls pagination state
	const [savedClassPolls, setSavedClassPolls] = useState<any[]>([]);

	const [previousPolls, setPreviousPolls] = useState<any[]>([]);
	const [currentPage, setCurrentPage] = useState(1);
	const [pageSize, setPageSize] = useState(10);
	const [totalPreviousPolls, setTotalPreviousPolls] = useState(0);
	const [isPreviousPollsLoading, setIsPreviousPollsLoading] = useState(false);
	const [openPreviousPollId, setOpenPreviousPollId] = useState<number | null>(
		null,
	);
	const [previousPollPrompt, setPreviousPollPrompt] = useState<string>("");
	const [previousPollPromptMD, setPreviousPollPromptMD] = useState<string>("");
	const [previousPollAnswers, setPreviousPollAnswers] = useState<
		{ answer: string; weight: number; color: string }[]
	>([]);

	const globalMessageAPI = useGlobalMessage();

	const canSeePolls = currentUserHasScope(userData, "class.poll.read");
	const canCreatePolls = currentUserHasScope(userData, "class.poll.create");

	function seedPollEditor(poll: {
		prompt: string;
		promptMD?: string;
		answers: {
			answer: string;
			weight: number;
			color: string;
			isCorrect?: boolean;
		}[];
		allowVoteChanges: boolean;
		allowTextResponses: boolean;
		blind: boolean;
		blindUntilEnded: boolean;
		autoEndTimer: number | null;
		autoEndThreshold: number | null;
		allowMultipleResponses: boolean;
	}) {
		onLoadPollIntoEditor({
			prompt: poll.prompt,
			promptMD: poll.promptMD || '',
			answers: poll.answers.map((answer) => ({
				answer: answer.answer,
				weight: answer.weight ?? 1,
				color: answer.color,
				isCorrect: Boolean(answer.isCorrect),
			})),
			allowVoteChanges: poll.allowVoteChanges,
			allowTextResponses: poll.allowTextResponses,
			blind: poll.blind,
			blindUntilEnded: poll.blindUntilEnded,
			autoEndTimer: secondsToMilliseconds(poll.autoEndTimer),
			autoEndThreshold: poll.autoEndThreshold,
			allowMultipleResponses: poll.allowMultipleResponses,
		});
	}

	function startPoll(id: number) {
		const poll: any = { ...defaultPolls.filter((e) => e.id == id)[0] };

		if (!classData?.isActive) {
			globalMessageAPI.error(messageTemplates.poll_class_inactive_error);
			return;
		}

		socket?.emit("startPoll", poll);
		setOpenModalId(null);
	}

	// The previous polls and saved templates only change when a poll starts,
	// ends or is cleared. The effect depends on those values instead of the
	// classData object, which is replaced for every student response and would
	// otherwise refetch both lists each time.
	const classId = classData?.id;
	const pollStatus = classData?.poll?.status;
	const pollStartTime = classData?.poll?.startTime;

	useEffect(() => {
		if (!classId || !canSeePolls) return;

		setIsPreviousPollsLoading(true);
		const offset = (currentPage - 1) * pageSize;

		getPolls(classId, pageSize, offset)
			.then((data) => {
				if (data.success) {
					const pollsData = Array.isArray(data.data?.polls)
						? data.data.polls
						: Array.isArray(data.data)
							? data.data
							: [];
					const total =
						typeof data.data?.pagination?.total === "number"
							? data.data.pagination.total
							: pollsData.length;
					setPreviousPolls(pollsData);
					setTotalPreviousPolls(total);
				}
			})
			.finally(() => {
				setIsPreviousPollsLoading(false);
			});

		getClassPollTemplates(classId)
			.then((data) => {
				if (data.success) {
					const pollsData = Array.isArray(data.data?.polls)
						? data.data.polls
						: Array.isArray(data.data)
							? data.data
							: [];
					setSavedClassPolls(pollsData);
				}
			})
	}, [
		classId,
		pollStatus,
		pollStartTime,
		canSeePolls,
		currentPage,
		pageSize,
	]);

	return (
		<>
			<Flex
				align="stretch"
				justify="space-between"
				gap={30}
				style={{
					height: "100%",
					minHeight: 0,
					padding: 20,
					paddingBottom: 8,
				}}
				vertical={isMobile}
			>
				<Flex
					vertical
					align="center"
					justify="start"
					style={{
						height: isMobile ? "min-content" : "100%",
						width: isMobile ? "100%" : "300px",
						flexShrink: 0,
					}}
				>
					<Title level={isMobile ? 3 : 2}>Default Polls</Title>
					{[...defaultPolls, ...savedClassPolls].map((poll, index) => {
						// Default and saved polls can share numeric ids
						const modalKey =
							index < defaultPolls.length
								? `default-${poll.id}`
								: `saved-${poll.id}`;
						return (
							<Fragment key={modalKey}>
								<div
									style={{ marginTop: "10px", width: "100%" }}
								>
									<Space.Compact style={{width: '100%'}}>
										<Button
											type="primary"
											style={{
												width: "100%",
												fontSize:
													"clamp(12px, 1.5vw, 16px)",
												overflow: "hidden",
												textOverflow: "ellipsis",
												display: "block",
												whiteSpace: "nowrap",
											}}
											onClick={() => startPoll(poll.id)}
										>
											<Text strong>{poll.prompt}</Text>
										</Button>
										<Button
											type="primary"
											onClick={() => {
												seedPollEditor(poll);
											}}
										>
											<IonIcon icon={IonIcons.pencil} />
										</Button>
									</Space.Compact>
								</div>
								{poll.divider && (
									<Divider
										style={{
											marginTop: "15px",
											marginBottom: "5px",
										}}
									/>
								)}
							</Fragment>
						);
					})}
				</Flex>
				<Flex
					vertical
					align="center"
					justify="start"
					style={{
						height: "100%",
						minHeight: 0,
						flex: 1,
						width: "100%",
						paddingBottom: 20,
						...(isMobile
							? {
									borderTop: `2px solid ${isDark ? "#0002" : "#fff2"}`,
									paddingTop: "20px",
									overflowY: "scroll",
								}
							: {
									borderLeft: `2px solid ${isDark ? "#0002" : "#fff2"}`,
									paddingLeft: "20px",
									paddingRight: "20px",
									overflowY: "scroll",
								}),
					}}
				>
					<Title level={isMobile ? 3 : 2}>Previous Polls</Title>
					{isPreviousPollsLoading ? (
						<Spin style={{ marginTop: "20px" }} />
					) : previousPolls.length === 0 || !canSeePolls ? (
						<Text type="secondary">
							No previous polls available
						</Text>
					) : (
						<>
							<Row gutter={[16, 4]} style={{ width: "100%" }}>
								{previousPolls.map((poll) => {
									return (
										<Col
											key={poll.globalPollId}
											xs={24}
											sm={12}
											lg={8}
										>
											<div
												style={{
													marginTop: "10px",
													width: "100%",
												}}
											>
												<Space.Compact style={{width: '100%'}}>
													<Button
														type="primary"
														style={{
															width: "100%",
															fontSize:
																"clamp(12px, 1.5vw, 16px)",
															overflow: "hidden",
															textOverflow: "ellipsis",
															display: "block",
															whiteSpace: "nowrap",
														}}
														onClick={() => startPoll(poll)}
													>
														<Text strong>{poll.prompt}</Text>
													</Button>
													<Button
														type="primary"
														onClick={() => {
															seedPollEditor(poll);
														}}
													>
														<IonIcon icon={IonIcons.pencil} />
													</Button>
												</Space.Compact>
											</div>
										</Col>
									);
								})}
							</Row>
							{totalPreviousPolls > 0 && (
								<Flex
									style={{
										margin: 0,
										position: "absolute",
										bottom: 8,
									}}
								>
									<CustomPagination
										currentPage={currentPage}
										pageSize={pageSize}
										total={totalPreviousPolls}
										
										onChange={(page, size) => {
											setCurrentPage(page);
											setPageSize(size);
										}}

										style={{ marginTop: "20px" }}

									/>
								</Flex>
							)}
						</>
					)}
				</Flex>
			</Flex>
		</>
	);
}
