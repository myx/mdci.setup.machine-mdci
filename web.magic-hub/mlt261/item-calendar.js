// Things at a time, as a day, a week, a month or a plain list. See docs/controls.md, "A calendar".

import { buttonNode } from "./buttons.js";
import { itemNode } from "./items.js";
import { el, replaceChildren, setText } from "./markup.js";
import "./size-watch.js";
import { syncList } from "./sync-list.js";
import { momentDate, pageLanguage } from "./values.js";

const DAY_TIME = 86400000, MINUTE_TIME = 60000;

/** With less room than this, in pixels, there is the plain list alone. */
const TABLE_WIDTH = 600;

const VIEW_NAMES = ["day", "week", "month", "list"];

/** So many rows a day of a month has. With more of them, the last place counts the others. */
const MONTH_ROWS = 4;

/** What the arrows go through, but for what a closed fold holds. */
const STOP_PARTS = "[data-minute] > :is(.tile, summary), .calendar-date, .calendar-more";

/** A day is a text such as `2026-05-04`, so no time zone and no change of the clock shifts it. */
const dayAfter = (dayText, dayCount) => new Date(Date.parse(dayText) + dayCount * DAY_TIME).toISOString().slice(0, 10);

/** The first day of the month that comes so many months after the one of this day. */
const monthAfter = (dayText, monthCount) => new Date(Date.UTC(Number(dayText.slice(0, 4)), Number(dayText.slice(5, 7)) - 1 + monthCount)).toISOString().slice(0, 10);

const mondayBefore = (dayText) => dayAfter(dayText, -((new Date(dayText).getUTCDay() + 6) % 7));

const dayName = (dayText, nameParts) => new Date(dayText).toLocaleDateString(pageLanguage(), { ...nameParts, timeZone: "UTC" });

const ownZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone;

export class ItemCalendar {
	#calendarNode;
	#titleNode = el("calendar-title", { role: "status" });
	#viewsNode;
	#faultNode = el("calendar-fault");
	#noneNode = el("calendar-none", { hidden: true });
	#sheetNode;
	#zoneName;
	#zoneFormat;
	#readEntries;
	#menuNode;
	#readNow;
	#viewName;
	#dayText;
	#dayList = [];
	#entryList = [];
	#isAnswered = false;
	#sheetKey = "";
	#isNarrow = false;
	#askNumber = 0;
	#minuteTimer = 0;
	#lineNode = el("now-line", { "aria-hidden": "true" });

	/** The calendar comes into `hostNode`. `readEntries({ from, until })` gives a promise of the entries of a span, and `menuNode(entry)` a button for the menu of one. */
	constructor(hostNode, { label: calendarLabel, zone: zoneName = ownZone(), view: viewName = "week", readEntries, menuNode = null, readNow = Date.now }) {
		this.#zoneName = zoneName;
		this.#zoneFormat = new Intl.DateTimeFormat("en-US", { timeZone: zoneName, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
		this.#readEntries = readEntries;
		this.#menuNode = menuNode;
		this.#readNow = readNow;
		this.#viewName = viewName;
		this.#dayText = this.#placeOf(readNow()).dayText;
		this.#viewsNode = el("calendar-views", { role: "group" }, ...VIEW_NAMES.map((knownName) => el("button", { type: "button", class: `view-${knownName}`, onClick: () => this.open({ view: knownName }) })));
		const stepButton = (buttonName, dayOf) => Object.assign(buttonNode(buttonName, null), { onclick: () => this.open({ day: dayOf() }) });
		const dayBeside = (stepCount) => this.#spanName === "month" ? monthAfter(this.#dayText, stepCount) : dayAfter(this.#dayText, this.#spanName === "day" ? stepCount : 7 * stepCount);
		this.#sheetNode = el("calendar-sheet");
		this.#sheetNode.addEventListener("keydown", (keyEvent) => this.#onKeyDown(keyEvent));
		this.#sheetNode.addEventListener("focusin", ({ target: focusedNode }) => focusedNode.matches(STOP_PARTS) && this.#setStop(focusedNode));
		this.#calendarNode = hostNode.appendChild(el("item-calendar", { role: "group", "aria-label": calendarLabel },
			el("calendar-bar", null,
				stepButton("calendar-back", () => dayBeside(-1)),
				stepButton("calendar-today", () => this.#placeOf(this.#readNow()).dayText),
				stepButton("calendar-on", () => dayBeside(1)),
				this.#titleNode, el("calendar-zone", null, zoneName === ownZone() ? null : zoneName), this.#viewsNode),
			this.#faultNode, this.#noneNode, this.#sheetNode));
		this.#takeWidth(this.#calendarNode.clientWidth);
		// a screen that comes back has a size again, and its line of now goes on
		this.#calendarNode.sizeObserver = new ResizeObserver(([{ contentRect: shownBox }]) => {
			// what is drawn while sizes are told is an error of the page
			shownBox.width > 0 && this.#dayList.length > 0 && setTimeout(() => this.#takeWidth(shownBox.width) ? this.open() : this.#minuteTimer || this.#draw());
		});
		this.#calendarNode.sizeObserver.observe(this.#calendarNode);
	}

	/** Shows a view of the span that holds this day. Without them the ones that are shown. The service is asked where the span is another one. */
	open({ view: viewName = this.#viewName, day: dayText = this.#dayText } = {}) {
		this.#viewName = viewName;
		this.#dayText = dayText;
		const isMonth = this.#spanName === "month", isWholeWeeks = this.#spanName === "week" || this.#isMonthTable;
		let firstDay = isMonth ? monthAfter(dayText, 0) : dayText, lastDay = isMonth ? dayAfter(monthAfter(dayText, 1), -1) : dayText;
		if (isWholeWeeks) {
			firstDay = mondayBefore(firstDay);
			lastDay = dayAfter(mondayBefore(lastDay), 6);
		}
		const dayList = Array.from({ length: (Date.parse(lastDay) - Date.parse(firstDay)) / DAY_TIME + 1 }, (emptySlot, dayIndex) => dayAfter(firstDay, dayIndex));
		const isOther = dayList.join() !== this.#dayList.join();
		if (isOther) {
			this.#dayList = dayList;
			this.#entryList = [];
			this.#isAnswered = false;
		}
		this.#draw();
		isOther && this.refresh();
	}

	/** Asks for the shown span again. What stands there stays until the answer. */
	async refresh() {
		this.#askNumber += 1;
		const askNumber = this.#askNumber;
		this.#calendarNode.setAttribute("aria-busy", "true");
		replaceChildren(this.#faultNode);
		try {
			const entryList = await this.#readEntries({ from: new Date(this.#dayStart(this.#dayList[0])).toISOString(), until: new Date(this.#dayStart(dayAfter(this.#dayList.at(-1), 1))).toISOString() });
			if (askNumber !== this.#askNumber) {
				return;
			}
			this.#entryList = entryList;
			this.#isAnswered = true;
			this.#draw();
		} catch (readError) {
			if (askNumber !== this.#askNumber) {
				return;
			}
			replaceChildren(this.#faultNode, el("find-fault", { role: "alert" }, el("span", null, readError.detail ?? readError.message), Object.assign(buttonNode("retry", null, { look: "command" }), { onclick: () => {
				this.#focusView();
				this.refresh();
			} })));
		}
		this.#calendarNode.removeAttribute("aria-busy");
	}

	/** How much is shown. The view `list` is one of a week. */
	get #spanName() {
		return this.#viewName === "list" ? "week" : this.#viewName;
	}

	get #isList() {
		return this.#isNarrow || this.#viewName === "list";
	}

	get #isMonthTable() {
		return this.#viewName === "month" && !this.#isNarrow;
	}

	/** The sheet is built anew, so the focus goes to the name of the view. */
	#openDay(dayText) {
		this.open({ view: "day", day: dayText });
		this.#focusView();
	}

	#focusView() {
		this.#viewsNode.querySelector("[aria-pressed=true]").focus();
	}

	/** Whether the room for a table came or went. */
	#takeWidth(calendarWidth) {
		const wasNarrow = this.#isNarrow;
		this.#isNarrow = calendarWidth > 0 && calendarWidth < TABLE_WIDTH;
		// every view is a list there
		this.#viewsNode.lastChild.hidden = this.#isNarrow;
		return wasNarrow !== this.#isNarrow;
	}

	/** The day and the time of the clock at a moment, in the zone of the calendar. */
	#placeOf(momentTime) {
		const { year: yearText, month: monthText, day: dateText, hour: hourText, minute: minuteText } = Object.fromEntries(this.#zoneFormat.formatToParts(momentTime).map(({ type: partType, value: partText }) => [partType, partText]));
		return { dayText: `${yearText}-${monthText}-${dateText}`, hourNumber: Number(hourText), minuteNumber: Number(minuteText) };
	}

	/** When a day begins. The second turn takes the change of the clock between the first guess and the day. */
	#dayStart(dayText) {
		let startTime = Date.parse(dayText);
		for (let turnCount = 0; turnCount < 2; turnCount += 1) {
			const { dayText: shownDay, hourNumber, minuteNumber } = this.#placeOf(startTime);
			startTime -= Date.parse(shownDay) + (hourNumber * 60 + minuteNumber) * MINUTE_TIME - Date.parse(dayText);
		}
		return startTime;
	}

	#draw() {
		const nowTime = this.#readNow(), nowPlace = this.#placeOf(nowTime), isList = this.#isList, isMonth = this.#viewName === "month", [firstDay] = this.#dayList, lastDay = this.#dayList.at(-1);
		const sheetKey = `${this.#viewName} ${this.#isNarrow} ${firstDay} ${nowPlace.dayText}`;
		if (sheetKey !== this.#sheetKey) {
			this.#sheetKey = sheetKey;
			this.#sheetNode.dataset.view = this.#viewName;
			isList ? this.#buildList(nowPlace.dayText) : isMonth ? this.#buildMonth(nowPlace.dayText) : this.#buildTable(nowPlace.dayText);
			setText(this.#titleNode, isMonth ? dayName(this.#dayText, { month: "long", year: "numeric" }) : new Intl.DateTimeFormat(pageLanguage(), { dateStyle: "long", timeZone: "UTC" }).formatRange(new Date(firstDay), new Date(lastDay)));
			for (const viewNode of this.#viewsNode.children) {
				viewNode.setAttribute("aria-pressed", String(viewNode.className === `view-${this.#isNarrow ? this.#spanName : this.#viewName}`));
			}
		}
		const rowsByPlace = this.#sortRows(nowTime);
		this.#noneNode.hidden = !(isList && isMonth && this.#isAnswered && rowsByPlace.size === 0);
		this.#lineNode.remove();
		for (const placeNode of this.#sheetNode.querySelectorAll("[data-day]")) {
			const { day: placeDay, hour: placeHour } = placeNode.dataset;
			let placeRows = rowsByPlace.get(placeHour === undefined ? placeDay : `${placeDay} ${placeHour}`) ?? [];
			if (this.#isMonthTable && placeRows.length > MONTH_ROWS) {
				const otherEntries = placeRows.slice(MONTH_ROWS - 1).flatMap((rowData) => rowData.innerRows ?? [rowData]);
				placeRows = [...placeRows.slice(0, MONTH_ROWS - 1), { id: "more", moreCount: otherEntries.length, isFailed: otherEntries.some(({ entryData }) => entryData.state === "failed") }];
			}
			syncList(placeNode, placeRows, {
				stamp: JSON.stringify,
				build: (rowData) => rowData.moreCount ? this.#fillRow(el("button", { type: "button", class: "calendar-more", onClick: () => this.#openDay(placeDay) }), rowData) : this.#fillRow(rowData.innerRows ? el("details", null, el("summary"), el("calendar-entries")) : el("calendar-entry"), rowData),
				update: (rowNode, rowData) => this.#fillRow(rowNode, rowData)
			});
			if (placeDay === nowPlace.dayText && isList) {
				placeNode.insertBefore(this.#lineNode, placeNode.querySelector(":scope > [data-when=to-come]"));
			} else if (placeDay === nowPlace.dayText && Number(placeHour) === nowPlace.hourNumber) {
				this.#lineNode.style.insetBlockStart = `${nowPlace.minuteNumber / 60 * 100}%`;
				placeNode.append(this.#lineNode);
			}
		}
		const stopNodes = this.#stopNodes();
		stopNodes.length > 0 && this.#setStop(stopNodes.find((stopNode) => stopNode.tabIndex === 0 && stopNode.dataset.isStop) ?? this.#sheetNode.querySelector("[aria-current] > .calendar-date") ?? stopNodes[0]);
		clearTimeout(this.#minuteTimer);
		this.#minuteTimer = setTimeout(() => {
			this.#minuteTimer = 0;
			this.#calendarNode.checkVisibility() && this.#draw();
		}, MINUTE_TIME - Date.now() % MINUTE_TIME);
	}

	/** The rows of each place by time. Those of one `kind` and `state` in an hour are one row, and in a month those of a day. */
	#sortRows(nowTime) {
		const spanStart = this.#dayStart(this.#dayList[0]), shownDays = new Set(this.#dayList), rowsByPlace = new Map(), foldByKey = new Map();
		const timedEntries = this.#entryList.map((entryData) => ({ entryData, startTime: momentDate(entryData.moment).getTime(), endTime: entryData.until ? momentDate(entryData.until).getTime() : null }));
		for (const { entryData, startTime, endTime } of timedEntries.sort((oneEntry, otherEntry) => oneEntry.startTime - otherEntry.startTime)) {
			// what began before the span stands at its beginning, as long as it goes on
			const { dayText, hourNumber, minuteNumber } = this.#placeOf(Math.max(startTime, spanStart));
			if (!shownDays.has(dayText) || (endTime ?? startTime) < spanStart) {
				continue;
			}
			const isMonth = this.#viewName === "month", placeKey = this.#isList || isMonth ? dayText : `${dayText} ${hourNumber}`, foldKey = entryData.kind === undefined ? `entry ${entryData.id}` : `fold ${dayText} ${isMonth ? "" : hourNumber} ${entryData.kind} ${entryData.state ?? ""}`;
			const entryRow = { id: `entry ${entryData.id}`, entryData, startTime, endTime, minuteOfDay: hourNumber * 60 + minuteNumber, when: startTime > nowTime ? "to-come" : endTime !== null && endTime > nowTime ? "now" : "past" };
			if (foldByKey.has(foldKey)) {
				foldByKey.get(foldKey).innerRows.push(entryRow);
				continue;
			}
			const foldRow = { id: foldKey, innerRows: [entryRow] };
			foldByKey.set(foldKey, foldRow);
			rowsByPlace.has(placeKey) || rowsByPlace.set(placeKey, []);
			rowsByPlace.get(placeKey).push(foldRow);
		}
		for (const [placeKey, foldRows] of rowsByPlace) {
			rowsByPlace.set(placeKey, foldRows.map((foldRow) => foldRow.innerRows.length > 1 ? foldRow : foldRow.innerRows[0]));
		}
		return rowsByPlace;
	}

	/** Whether it is past, running or to come, and the times of the clock. The second one may be none. */
	#timesOf(startTime, endTime) {
		const isInDay = this.#placeOf(startTime).dayText === this.#placeOf(endTime ?? startTime).dayText;
		const [startNode, endNode] = [startTime, endTime].map((shownTime) => shownTime !== null && el("time", { datetime: new Date(shownTime).toISOString() }, new Date(shownTime).toLocaleString(pageLanguage(), { hour: "2-digit", minute: "2-digit", weekday: isInDay ? undefined : "short", timeZone: this.#zoneName })));
		return [el("entry-when"), startNode, endNode && "–", endNode];
	}

	#fillRow(rowNode, { innerRows, moreCount, isFailed, entryData, startTime, endTime, minuteOfDay, when: whenWord }) {
		if (moreCount) {
			replaceChildren(rowNode, el("span", null, `+${moreCount}`), isFailed && el("i", { class: "state", "data-state": "failed" }));
			return rowNode;
		}
		if (innerRows) {
			const [{ entryData: firstData, startTime: firstTime, minuteOfDay: firstMinute, when: firstWhen }] = innerRows, [summaryNode, listNode] = rowNode.children;
			rowNode.dataset.minute = firstMinute;
			rowNode.dataset.when = innerRows.at(-1).when === firstWhen ? firstWhen : "now";
			replaceChildren(summaryNode, el("b", null, firstData.name), el("span", null, this.#timesOf(firstTime, innerRows.at(-1).startTime)), firstData.state && el("i", { class: "state", "data-state": firstData.state }), el("i", { class: "count" }, innerRows.length));
			syncList(listNode, innerRows, { stamp: JSON.stringify, build: (innerRow) => this.#fillRow(el("calendar-entry"), innerRow), update: (innerNode, innerRow) => this.#fillRow(innerNode, innerRow) });
			return rowNode;
		}
		rowNode.dataset.minute = minuteOfDay;
		rowNode.dataset.when = whenWord;
		replaceChildren(rowNode, itemNode({ ...entryData, lines: [this.#timesOf(startTime, endTime), ...entryData.lines ?? []] }), this.#menuNode?.(entryData));
		return rowNode;
	}

	#buildTable(todayText) {
		const hourName = (hourNumber) => new Date(hourNumber * 3600000).toLocaleTimeString(pageLanguage(), { timeStyle: "short", timeZone: "UTC" });
		replaceChildren(this.#sheetNode, el("table", null,
			el("thead", null, el("tr", null, el("td"), ...this.#dayList.map((dayText) => el("th", { scope: "col", "aria-current": dayText === todayText && "date" }, el("button", { type: "button", onClick: () => this.#openDay(dayText) }, dayName(dayText, { weekday: "short", day: "numeric" })))))),
			el("tbody", null, ...Array.from({ length: 24 }, (emptySlot, hourNumber) => el("tr", null, el("th", { scope: "row" }, hourName(hourNumber)), ...this.#dayList.map((dayText) => el("td", { "data-day": dayText, "data-hour": hourNumber })))))));
	}

	/** Whole weeks. The first day of a month is named with it, so the days beside the month are told from its own. */
	#buildMonth(todayText) {
		const monthStart = this.#dayText.slice(0, 8);
		replaceChildren(this.#sheetNode, el("table", { class: "calendar-month" },
			el("thead", null, el("tr", null, ...this.#dayList.slice(0, 7).map((dayText) => el("th", { scope: "col" }, dayName(dayText, { weekday: "short" }))))),
			el("tbody", null, ...Array.from({ length: this.#dayList.length / 7 }, (emptySlot, weekIndex) => el("tr", null, ...this.#dayList.slice(weekIndex * 7, weekIndex * 7 + 7).map((dayText) => el("td", { "aria-current": dayText === todayText && "date", "data-outside": !dayText.startsWith(monthStart) && "true" },
				el("button", { type: "button", class: "calendar-date", "aria-label": dayName(dayText, { dateStyle: "full" }), onClick: () => this.#openDay(dayText) }, dayName(dayText, { day: "numeric", month: dayText.endsWith("-01") ? "short" : undefined })),
				el("calendar-entries", { "data-day": dayText }))))))));
	}

	#buildList(todayText) {
		replaceChildren(this.#sheetNode, ...this.#dayList.map((dayText) => el("calendar-day", { "aria-current": dayText === todayText && "date" }, el("h3", null, dayName(dayText, { weekday: "long", day: "numeric", month: "long" })), el("calendar-entries", { "data-day": dayText }))));
	}

	#stopNodes() {
		return [...this.#sheetNode.querySelectorAll(STOP_PARTS)].filter((stopNode) => !stopNode.closest("[inert]") && (stopNode.localName === "summary" || !stopNode.closest("details:not([open])")));
	}

	/** The Tab key comes to this one alone, and to the menu of it. */
	#setStop(chosenNode) {
		for (const pressedNode of this.#sheetNode.querySelectorAll("[data-minute] :is(button, summary), .calendar-date, .calendar-more")) {
			pressedNode.tabIndex = pressedNode === chosenNode || pressedNode.parentNode === chosenNode.parentNode ? 0 : -1;
			delete pressedNode.dataset.isStop;
		}
		chosenNode.dataset.isStop = "true";
	}

	#onKeyDown(keyEvent) {
		const focusedNode = keyEvent.target.closest(STOP_PARTS), dayOf = (stopNode) => stopNode.closest("[data-day]").dataset.day, minuteOf = (stopNode) => Number(stopNode.parentNode.dataset.minute);
		const dayStep = { ArrowLeft: -1, ArrowRight: 1 }[keyEvent.key], timeStep = { ArrowUp: -1, ArrowDown: 1 }[keyEvent.key], isList = this.#isList;
		if (!focusedNode || !(timeStep || dayStep && !isList) || keyEvent.altKey || keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.shiftKey) {
			return;
		}
		keyEvent.preventDefault();
		const stopNodes = this.#stopNodes(), isForward = dayStep > 0 !== this.#calendarNode.matches(":dir(rtl)");
		let nextNode;
		if (this.#isMonthTable) {
			// up and down through the day, then to the week beside it, and else to the date beside
			const dayNodes = [...this.#sheetNode.querySelectorAll("td")], focusedCell = focusedNode.closest("td"), innerNodes = stopNodes.filter((stopNode) => focusedCell.contains(stopNode));
			nextNode = timeStep && innerNodes[innerNodes.indexOf(focusedNode) + timeStep]
				|| dayNodes[dayNodes.indexOf(focusedCell) + (timeStep ? 7 * timeStep : isForward ? 1 : -1)]?.querySelector(".calendar-date");
			nextNode?.focus();
			return;
		}
		const focusedDay = dayOf(focusedNode);
		if (timeStep) {
			const walkedNodes = isList ? stopNodes : stopNodes.filter((stopNode) => dayOf(stopNode) === focusedDay);
			nextNode = walkedNodes[walkedNodes.indexOf(focusedNode) + timeStep];
		} else {
			const otherNodes = stopNodes.filter((stopNode) => isForward ? dayOf(stopNode) > focusedDay : dayOf(stopNode) < focusedDay);
			const nextDay = otherNodes.map(dayOf).reduce((nearDay, otherDay) => nearDay === "" || (isForward ? otherDay < nearDay : otherDay > nearDay) ? otherDay : nearDay, "");
			const distanceOf = (stopNode) => Math.abs(minuteOf(stopNode) - minuteOf(focusedNode));
			nextNode = otherNodes.filter((stopNode) => dayOf(stopNode) === nextDay).reduce((nearNode, stopNode) => nearNode && distanceOf(nearNode) <= distanceOf(stopNode) ? nearNode : stopNode, undefined);
		}
		nextNode?.focus();
	}
}
