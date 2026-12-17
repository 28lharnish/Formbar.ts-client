import {
	Button,
	Flex,
	Tooltip,
	Typography,
	Input,
	Popover,
	Select,
	Switch,
	Card,
} from "antd";
const { Title } = Typography;

import StudentObject from "@components/StudentObject";

import {
	useClassData,
	useUserData,
	useSettings,
	useMobileDetect,
} from "@/main";
import { useEffect, useRef, useState } from "react";
import * as IonIcons from "ionicons/icons";
import { IonIcon } from "@ionic/react";
import type { Student } from "@/types";
import { currentUserHasScope, getStudentScopeCount } from "@utils/scopeUtils";
import { socket } from "@utils/socket";
import PollButton from "../PollButton";

export default function Dashboard({
	openModalId,
	setOpenModalId,
}: {
	openModalId: number | null;
	setOpenModalId: React.Dispatch<React.SetStateAction<number | null>>;
}) {
	const isMobile = useMobileDetect();

	const [searchQuery, setSearchQuery] = useState<string>("");

	const [sortType, setSortType] = useState<
		| "Name"
		| "Permissions"
		| "Response Order"
		| "Response Time"
		| "Response Text"
		| "Help Time"
	>("Name");

	const [sortDirection, setSortDirection] = useState<"▲" | "▼">("▲");

	const [filterState, setFilterState] = useState<{
		answeredPoll: boolean;
		needsHelp: boolean;
		onBreak: boolean;
		canVote: boolean;
	}>({
		answeredPoll: false,
		needsHelp: false,
		onBreak: false,
		canVote: false,
	});

	const [matchAllFilters, setMatchAllFilters] = useState<boolean>(false);

	const { classData } = useClassData();
	const { userData } = useUserData();
	const { settings } = useSettings();

	const [excludedRespondents, setExcludedRespondents] = useState<number[]>(
		[],
	);
	const animatedStudentIds = useRef<Set<number>>(new Set());

  	const [sidebarActiveTab, setSidebarActiveTab] = useState<string>('sort');

	const sidebarTabChange = (key: string) => {
		setSidebarActiveTab(key);
	};

	const canSeeUsers = currentUserHasScope(userData, "class.students.read");

	useEffect(() => {
		if (!classData?.poll) return;
		setExcludedRespondents(classData.poll.excludedRespondents || []);
	}, [classData]);

	const students =
		classData && classData.students
			? (Object.values(classData.students) as Student[])
			: [];

	if (!classData || !classData.students) {
		return (
			<Flex
				style={{ width: "100%", height: "100%" }}
				justify="center"
				align="center"
			>
				<Title>Loading...</Title>
			</Flex>
		);
	}

	function sortStudents(students: Student[]) {
		const sorted = [...students];
		const compareOfflineLast = (a: Student, b: Student) => {
			if (a.isOffline === b.isOffline) return 0;
			return a.isOffline ? 1 : -1;
		};

		switch (sortType) {
			case "Name":
				sortDirection === "▲"
					? sorted.sort(
							(a, b) =>
								compareOfflineLast(a, b) ||
								a.displayName.localeCompare(b.displayName, undefined, {
									numeric: true,
									sensitivity: "base",
								}),
						)
					: sorted.sort(
							(a, b) =>
								compareOfflineLast(a, b) ||
								b.displayName.localeCompare(a.displayName, undefined, {
									numeric: true,
									sensitivity: "base",
								}),
						);
				break;
			case "Permissions":
				sorted.sort((a, b) => {
					const offlinePriority = compareOfflineLast(a, b);
					if (offlinePriority !== 0) return offlinePriority;

					const aScopeCount = getStudentScopeCount(a, classData);
					const bScopeCount = getStudentScopeCount(b, classData);

					if (aScopeCount === bScopeCount) {
						return a.displayName.localeCompare(b.displayName);
					}
					if (sortDirection === "▲")
						return aScopeCount > bScopeCount ? 1 : -1;
					else return aScopeCount < bScopeCount ? 1 : -1;
				});
				break;
			case "Response Order":
				sorted.sort((a, b) => {
					const offlinePriority = compareOfflineLast(a, b);
					if (offlinePriority !== 0) return offlinePriority;

					const aIndex =
						classData?.poll.responses.findIndex(
							(r: any) => r.answer === a.pollRes?.buttonRes,
						) || 0;
					const bIndex =
						classData?.poll.responses.findIndex(
							(r: any) => r.answer === b.pollRes?.buttonRes,
						) || 0;
					if (sortDirection === "▲") return aIndex - bIndex;
					else return bIndex - aIndex;
				});
				break;
			case "Response Time":
				sorted.sort((a, b) => {
					const offlinePriority = compareOfflineLast(a, b);
					if (offlinePriority !== 0) return offlinePriority;

					const aTimeRaw = a.pollRes?.time;
					const bTimeRaw = b.pollRes?.time;
					// If aTimeRaw is empty string, force to bottom

					if (sortDirection === "▲") {
						if (aTimeRaw === "" && bTimeRaw !== "") return -1;
						if (bTimeRaw === "" && aTimeRaw !== "") return 1;
						if (aTimeRaw === "" && bTimeRaw === "") return 0;
						const aTime = new Date(aTimeRaw).getTime() || 0;
						const bTime = new Date(bTimeRaw).getTime() || 0;
						return aTime - bTime;
					} else {
						if (aTimeRaw === "" && bTimeRaw !== "") return 1;
						if (bTimeRaw === "" && aTimeRaw !== "") return -1;
						if (aTimeRaw === "" && bTimeRaw === "") return 0;
						const aTime = new Date(aTimeRaw).getTime() || 0;
						const bTime = new Date(bTimeRaw).getTime() || 0;
						return bTime - aTime;
					}
				});
				break;
			case "Response Text":
				sorted.sort((a, b) => {
					const offlinePriority = compareOfflineLast(a, b);
					if (offlinePriority !== 0) return offlinePriority;

					const aText = a.pollRes?.textRes || "";
					const bText = b.pollRes?.textRes || "";

					if (sortDirection === "▲")
						return aText.localeCompare(bText);
					else return bText.localeCompare(aText);
				});
				break;
			case "Help Time":
				if (sortDirection === "▲")
					sorted.sort(
						(a, b) =>
							compareOfflineLast(a, b) ||
							(a.help.time || 0) - (b.help.time || 0),
					);
				else
					sorted.sort(
						(a, b) =>
							compareOfflineLast(a, b) ||
							(b.help.time || 0) - (a.help.time || 0),
					);
				break;
		}
		return sorted;
	}

	const filteredStudents = canSeeUsers
		? students.filter((student) => {
				if(student.roles.class.some((e) => e.name == 'Banned')) return false;
				
				// Filters stack: student must match ALL enabled filters
				if (matchAllFilters) {
					if (filterState.answeredPoll && !student.pollRes?.buttonRes)
						return false;
					if (filterState.needsHelp && !student.help) return false;
					if (filterState.onBreak && !student.break) return false;
					if (
						filterState.canVote &&
						classData?.poll.excludedRespondents?.includes(
							student.id,
						)
					)
						return false;
					// Add more filters as needed
					return true;
				}
				// Filters OR: student must match at least one enabled filter
				if (
					!filterState.answeredPoll &&
					!filterState.needsHelp &&
					!filterState.onBreak &&
					!filterState.canVote
				) {
					return true; // No filters enabled, show all students
				}

				if (filterState.answeredPoll && student.pollRes?.buttonRes)
					return true;
				if (filterState.needsHelp && student.help) return true;
				if (filterState.onBreak && student.break) return true;
				if (
					filterState.canVote &&
					!classData?.poll.excludedRespondents?.includes(student.id)
				)
					return true;
				// Add more filters as needed
				return false;
			})
		: [];

	const displayedStudents = sortStudents(filteredStudents).filter((student) =>
		student.displayName.toLowerCase().includes(searchQuery.toLowerCase()),
	);

	function handleExcludeRespondent(studentId: number, exclude: boolean) {
		const normalizedStudentId = Number(studentId);

		setExcludedRespondents((currentExcluded) => {
			const nextExcluded = exclude
				? Array.from(new Set([...currentExcluded, normalizedStudentId]))
				: currentExcluded.filter((id) => id !== normalizedStudentId);

			socket?.emit("updateExcludedRespondents", nextExcluded);

			return nextExcluded;
		});
	}

	/**
	 * Students the bulk actions apply to: whoever is currently shown on the
	 * dashboard (so search and filters narrow the target), except the teacher
	 * and offline students, who the server excludes on its own.
	 * @returns The students that bulk vote changes should affect.
	 */
	function getBulkTargetStudents(): Student[] {
		return displayedStudents.filter(
			(student) => student.id !== userData?.id && !student.isOffline,
		);
	}

	/**
	 * Sets the voting state of several students with a single server update.
	 * @param studentIds - Students to change.
	 * @param mode - "exclude" or "include" to force a state, or "flip" to invert each student.
	 */
	function updateExcludedRespondentsBulk(
		studentIds: number[],
		mode: "exclude" | "include" | "flip",
	) {
		if (studentIds.length === 0) return;

		const targetIds = new Set(studentIds.map(Number));
		const nextExcluded = new Set(excludedRespondents.map(Number));

		targetIds.forEach((id) => {
			if (mode === "exclude") nextExcluded.add(id);
			else if (mode === "include") nextExcluded.delete(id);
			else if (nextExcluded.has(id)) nextExcluded.delete(id);
			else nextExcluded.add(id);
		});

		const nextList = Array.from(nextExcluded);
		setExcludedRespondents(nextList);
		socket?.emit("updateExcludedRespondents", nextList);
	}

	/**
	 * Flips voting on or off for every student currently shown.
	 */
	function handleSwitchAll() {
		updateExcludedRespondentsBulk(
			getBulkTargetStudents().map((student) => Number(student.id)),
			"flip",
		);
	}

	/**
	 * Toggles voting for every shown student who answered with the given response.
	 * If all of them are already disabled they are re-enabled, otherwise all are disabled.
	 * @param answer - The poll response whose respondents should be toggled.
	 */
	function handleSelectByResponse(answer: string) {
		const respondents = getBulkTargetStudents().filter((student) => {
			const buttonRes = student.pollRes?.buttonRes;
			return Array.isArray(buttonRes)
				? buttonRes.includes(answer)
				: buttonRes === answer;
		});
		const respondentIds = respondents.map((student) => Number(student.id));
		const allDisabled = respondentIds.every((id) =>
			excludedRespondents.includes(id),
		);

		updateExcludedRespondentsBulk(
			respondentIds,
			allDisabled ? "include" : "exclude",
		);
	}

	function getStudentAnimationStyle(
		studentId: number,
		index: number,
	): React.CSSProperties {
		const shouldAnimate = !animatedStudentIds.current.has(studentId);
		animatedStudentIds.current.add(studentId);

		return {
			height: "100%",
			...(shouldAnimate && !settings.accessibility.disableAnimations
				? {
						animation: "appear 0.25s ease-in forwards",
						animationDelay: `${index * 0.03}s`,
					}
				: {}),
		};
	}

	const sidebarTablist = [
		{
			key: 'sort',
			label: 'Sort',
			content: (
				<Flex vertical gap={10}>
					<Flex justify="space-between">
						<p>Sort by:</p>
						<Switch
							checked={
								sortDirection ===
								"▲"
							}
							onChange={() =>
								setSortDirection(
									sortDirection ===
										"▲"
										? "▼"
										: "▲",
								)
							}
							style={{
								flex: "0 0 auto",
							}}

							checkedChildren={"▲"}
							unCheckedChildren={"▼"}
						/>
					</Flex>
					<Flex gap={10} wrap vertical>
						{[
							"Name",
							"Permissions",
							"Response Order",
							"Response Time",
							"Response Text",
							"Help Time",
						].map((option) => (
							<Button
								key={option}
								type={sortType === option ? "primary" : "default"}
								onClick={() =>
									setSortType(option as typeof sortType)
								}
							>
								{option}
							</Button>
						))}
					</Flex>
				</Flex>
			)
		},
		{
			key: 'filter',
			label: 'Filter',
			content: (
				<Flex vertical gap={10}>
					<p>Filter by:</p>
					<Flex align="center" gap={10}>
						<Switch
							checked={
								matchAllFilters
							}
							onChange={() =>
								setMatchAllFilters(
									!matchAllFilters,
								)
							}
						/>
						<p>Match all filters?</p>
					</Flex>
					<Button
						variant="solid"
						className={
							filterState.answeredPoll
								? "high-contrast-filter-active"
								: undefined
						}
						color={
							filterState.answeredPoll
								? "green"
								: "red"
						}
						onClick={() => {
							setFilterState(
								(prev) => ({
									...prev,
									answeredPoll:
										!prev.answeredPoll,
								}),
							);
						}}
					>
						Answered Poll
					</Button>
					<Button
						variant="solid"
						className={
							filterState.needsHelp
								? "high-contrast-filter-active"
								: undefined
						}
						color={
							filterState.needsHelp
								? "green"
								: "red"
						}
						onClick={() => {
							setFilterState(
								(prev) => ({
									...prev,
									needsHelp:
										!prev.needsHelp,
								}),
							);
						}}
					>
						Needs Help
					</Button>
					<Button
						variant="solid"
						className={
							filterState.onBreak
								? "high-contrast-filter-active"
								: undefined
						}
						color={
							filterState.onBreak
								? "green"
								: "red"
						}
						onClick={() => {
							setFilterState(
								(prev) => ({
									...prev,
									onBreak:
										!prev.onBreak,
								}),
							);
						}}
					>
						On / Requesting Break
					</Button>
					<Button
						variant="solid"
						className={
							filterState.canVote
								? "high-contrast-filter-active"
								: undefined
						}
						color={
							filterState.canVote
								? "green"
								: "red"
						}
						onClick={() => {
							setFilterState(
								(prev) => ({
									...prev,
									canVote:
										!prev.canVote,
								}),
							);
						}}
					>
						Can Vote
					</Button>
				</Flex>
			),
		},
		{
			key: 'select',
			label: 'Select',
			content: (
				<Flex vertical gap={10}>
					<Button onClick={handleSwitchAll}>
						Switch All
					</Button>

					<p>Select by response:</p>
					<Flex vertical gap={4}>
					{
						classData?.poll.responses.map((res) =>
							<PollButton
								key={res.answer}
								wasLastAnswer={false}
								answerData={res}
								Respond={handleSelectByResponse}
							/>
						)
					}
					</Flex>
				</Flex>
			),
		},
	];

	return (
		<>
			<Flex
				style={{
					width: "100%",
					height: "100%",
					padding: 20,
					paddingBottom: 8,
				}}
				gap={20}
				justify="space-between"
			>
				<Flex
					style={{ flex: 1, minHeight: 0, minWidth: 0 }}
					gap={10}
				>
					<Flex
						vertical
						style={{ flex: 1, minHeight: 0, minWidth: 0 }}
					>
						<Flex
							align={isMobile ? "start" : "center"}
							gap={10}
							style={{
								paddingBottom: "10px",
								borderBottom: "1px solid var(--border-color)",
							}}
							vertical={isMobile}
						>
							<Title style={{ margin: "0" }} level={isMobile ? 3 : 1}>
								Dashboard
							</Title>
							<Flex gap={10} style={{ height: "60%" }}>
								<Input
									placeholder={
										"Search" + (isMobile ? "" : " students")
									}
									style={{ height: "100%", width: "100%" }}
									size="large"
									onChange={(e) => setSearchQuery(e.target.value)}
								/>
							</Flex>
						</Flex>
						<div
							style={{
								display: isMobile ? "flex" : "grid",
								flexDirection: isMobile ? "column" : "unset",
								gridTemplateColumns: isMobile
									? "unset"
									: "repeat(auto-fill, minmax(200px, 1fr))",
								gap: "16px",
								width: "100%",
								minHeight: 0,
								overflowY: "auto",
								padding: isMobile ? "20px 15px" : "0",
							}}
						>
							{
								// Show message if only one student (the teacher) is in the class
								(!canSeeUsers || students.length === 1) && (
									<p
										style={{
											gridColumn: "1 / -1",
											textAlign: "center",
											opacity: 0.75,
										}}
									>
										{canSeeUsers
											? "No students found."
											: "You do not have permission to view students."}
									</p>
								)
							}
							{canSeeUsers &&
								displayedStudents
									.filter((student) =>
										student.displayName
											.toLowerCase()
											.includes(searchQuery.toLowerCase()),
									)
									.map((student: any, index: number) =>
										student.id !== userData?.id ? (
											<StudentObject
												key={student.id}
												style={getStudentAnimationStyle(
													student.id,
													index,
												)}
												student={student}
												isVoteExcluded={
													excludedRespondents.includes(
													Number(student.id),
												) && !student.isOffline
												}
												onToggleVote={
													handleExcludeRespondent
												}
												openModalId={openModalId}
												setOpenModalId={setOpenModalId}
											/>
										) : null,
									)}
						</div>
					</Flex>
					<Flex>		
						<Card
							tabList={sidebarTablist}
							onTabChange={sidebarTabChange}
						>
							{sidebarTablist.find((e) => e.key == sidebarActiveTab)?.content}
						</Card>
					</Flex>
				</Flex>
			</Flex>
		</>
	);
}
