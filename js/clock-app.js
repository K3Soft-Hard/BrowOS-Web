// BrowOS Clock App — Live Clock, Stopwatch, Timer & First-Open BrowOS Bubble Card

(function () {
	const clockWindow = document.getElementById("clockWindow");
	const clockAppTime = document.getElementById("clockAppTime");
	const clockAppDate = document.getElementById("clockAppDate");
	const stopwatchTime = document.getElementById("stopwatchTime");
	const stopwatchStartButton = document.getElementById("stopwatchStartButton");
	const stopwatchResetButton = document.getElementById("stopwatchResetButton");
	const timerTime = document.getElementById("timerTime");
	const timerMinutes = document.getElementById("timerMinutes");
	const timerStartButton = document.getElementById("timerStartButton");
	const timerResetButton = document.getElementById("timerResetButton");

	if (!clockWindow || !clockAppTime || !stopwatchTime || !timerTime) {
		return;
	}

	let clockHasOpenedOnce = false;
	let swRunning = false;
	let swElapsed = 0;
	let swLastTick = 0;

	let timerRunning = false;
	let timerRemainingMs = (parseInt(timerMinutes && timerMinutes.value, 10) || 5) * 60000;
	let timerLastTick = 0;

	function formatStopwatch(ms) {
		const totalCentis = Math.floor(ms / 10);
		const centis = String(totalCentis % 100).padStart(2, "0");
		const totalSec = Math.floor(totalCentis / 100);
		const secs = String(totalSec % 60).padStart(2, "0");
		const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
		return mins + ":" + secs + "." + centis;
	}

	function formatTimer(ms) {
		const totalSec = Math.max(0, Math.ceil(ms / 1000));
		const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
		const secs = String(totalSec % 60).padStart(2, "0");
		return mins + ":" + secs;
	}

	function updateMainClock() {
		const now = new Date();
		clockAppTime.textContent = now.toLocaleTimeString([], {
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
		});
		if (clockAppDate) {
			clockAppDate.textContent = now.toLocaleDateString([], {
				weekday: "long",
				month: "long",
				day: "numeric",
				year: "numeric",
			});
		}
	}

	function toggleStopwatch() {
		swRunning = !swRunning;
		if (swRunning) {
			swLastTick = performance.now();
			if (stopwatchStartButton) stopwatchStartButton.textContent = "Pause";
		} else {
			if (stopwatchStartButton) stopwatchStartButton.textContent = "Start";
		}
		syncClockBubbleCard();
	}

	function resetStopwatch() {
		swRunning = false;
		swElapsed = 0;
		stopwatchTime.textContent = "00:00.00";
		if (stopwatchStartButton) stopwatchStartButton.textContent = "Start";
		syncClockBubbleCard();
	}

	function toggleTimer() {
		if (!timerRunning && timerRemainingMs <= 0) {
			timerRemainingMs = (parseInt(timerMinutes && timerMinutes.value, 10) || 5) * 60000;
		}
		timerRunning = !timerRunning;
		if (timerRunning) {
			timerLastTick = performance.now();
			if (timerStartButton) timerStartButton.textContent = "Pause";
		} else {
			if (timerStartButton) timerStartButton.textContent = "Start";
		}
		syncClockBubbleCard();
	}

	function resetTimer() {
		timerRunning = false;
		timerRemainingMs = (parseInt(timerMinutes && timerMinutes.value, 10) || 5) * 60000;
		timerTime.textContent = formatTimer(timerRemainingMs);
		if (timerStartButton) timerStartButton.textContent = "Start";
		syncClockBubbleCard();
	}

	if (stopwatchStartButton) stopwatchStartButton.addEventListener("click", toggleStopwatch);
	if (stopwatchResetButton) stopwatchResetButton.addEventListener("click", resetStopwatch);
	if (timerStartButton) timerStartButton.addEventListener("click", toggleTimer);
	if (timerResetButton) timerResetButton.addEventListener("click", resetTimer);

	if (timerMinutes) {
		timerMinutes.addEventListener("change", () => {
			if (!timerRunning) {
				const mins = Math.min(999, Math.max(1, parseInt(timerMinutes.value, 10) || 5));
				timerMinutes.value = String(mins);
				timerRemainingMs = mins * 60000;
				timerTime.textContent = formatTimer(timerRemainingMs);
				syncClockBubbleCard();
			}
		});
	}

	function buildClockBubbleHtml() {
		const swStr = formatStopwatch(swElapsed);
		const tmStr = formatTimer(timerRemainingMs);
		const swBtnLabel = swRunning ? "Pause" : "Start";
		const tmBtnLabel = timerRunning ? "Pause" : "Start";

		return `
			<div style="display:flex;flex-direction:column;gap:8px;">
				<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:10px;background:rgba(255,255,255,0.07);">
					<div>
						<div style="font-size:10.5px;opacity:0.72;">TIMER</div>
						<div style="font-family:monospace;font-size:15px;font-weight:700;">${tmStr}</div>
					</div>
					<div style="display:flex;gap:5px;">
						<button type="button" data-bubble-action="timer-toggle">${tmBtnLabel}</button>
						<button type="button" data-bubble-action="timer-reset" style="background:rgba(255,255,255,0.14);">Reset</button>
					</div>
				</div>

				<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:10px;background:rgba(255,255,255,0.07);">
					<div>
						<div style="font-size:10.5px;opacity:0.72;">STOPWATCH</div>
						<div style="font-family:monospace;font-size:15px;font-weight:700;">${swStr}</div>
					</div>
					<div style="display:flex;gap:5px;">
						<button type="button" data-bubble-action="sw-toggle">${swBtnLabel}</button>
						<button type="button" data-bubble-action="sw-reset" style="background:rgba(255,255,255,0.14);">Reset</button>
					</div>
				</div>
			</div>
		`;
	}

	function syncClockBubbleCard() {
		if (!clockHasOpenedOnce) return;
		const api = window.browosApi;
		if (!api || !api.bubble) return;

		api.bubble.showCard({
			id: "clock:main",
			appId: "clock",
			appName: "Clock",
			title: "Clock",
			html: buildClockBubbleHtml(),
		});
	}

	function installClockBubbleBridge() {
		if (typeof window.sdkSendBubbleAction !== "function" || window.sdkSendBubbleAction.__bosClockHooked) {
			return false;
		}
		const prevBridge = window.sdkSendBubbleAction;
		const wrapped = function (appId, action, value) {
			if (appId === "clock") {
				if (action === "timer-toggle") {
					toggleTimer();
					return;
				}
				if (action === "timer-reset") {
					resetTimer();
					return;
				}
				if (action === "sw-toggle") {
					toggleStopwatch();
					return;
				}
				if (action === "sw-reset") {
					resetStopwatch();
					return;
				}
			}
			return prevBridge.apply(this, arguments);
		};
		wrapped.__bosClockHooked = true;
		window.sdkSendBubbleAction = wrapped;
		return true;
	}

	// Only activate Clock's Bubble card after Clock has been opened at least once
	function markClockOpenedIfVisible() {
		if (!clockHasOpenedOnce && clockWindow.classList.contains("show")) {
			clockHasOpenedOnce = true;
			installClockBubbleBridge();
			syncClockBubbleCard();
		}
	}

	new MutationObserver(markClockOpenedIfVisible).observe(clockWindow, {
		attributes: true,
		attributeFilter: ["class"],
	});

	let lastBubbleSyncAt = 0;

	setInterval(() => {
		const nowPerf = performance.now();
		updateMainClock();

		if (swRunning) {
			swElapsed += nowPerf - swLastTick;
			swLastTick = nowPerf;
			stopwatchTime.textContent = formatStopwatch(swElapsed);
		}

		if (timerRunning) {
			timerRemainingMs -= nowPerf - timerLastTick;
			timerLastTick = nowPerf;
			if (timerRemainingMs <= 0) {
				timerRemainingMs = 0;
				timerRunning = false;
				if (timerStartButton) timerStartButton.textContent = "Start";
				if (window.browosApi && typeof window.browosApi.notify === "function") {
					window.browosApi.notify("Clock", "Timer finished!");
				}
			}
			timerTime.textContent = formatTimer(timerRemainingMs);
		}

		if (clockHasOpenedOnce && (swRunning || timerRunning) && nowPerf - lastBubbleSyncAt >= 900) {
			lastBubbleSyncAt = nowPerf;
			syncClockBubbleCard();
		}
	}, 80);

	updateMainClock();
	timerTime.textContent = formatTimer(timerRemainingMs);
	markClockOpenedIfVisible();
})();
