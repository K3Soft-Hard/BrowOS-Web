// Standalone Mod Manager App Controller (apps/modmanager/app.js)
// Shares storage keys with js/builtin-updates.js, includes plain-text 3210123 verification PIN,
// and renders the Figlet ASCII Rooting/Patching reboot screen.

(function () {
	const ROOT_ENABLED_KEY = "browos-root-enabled";
	const MODS_STORE_KEY = "browos-mods-v2";
	const MOD_GROUPS_KEY = "browos-mod-groups-v1";
	const CUSTOM_VFS_FILES_KEY = "browos-mod-custom-files-v1";
	const VERIFICATION_PIN = "3210123";

	function loadJson(key, fallback) {
		try {
			const raw = localStorage.getItem(key);
			if (!raw) return fallback;
			const parsed = JSON.parse(raw);
			return parsed !== null ? parsed : fallback;
		} catch (e) {
			return fallback;
		}
	}

	function saveJson(key, val) {
		try {
			localStorage.setItem(key, JSON.stringify(val));
		} catch (e) {}
	}

	let isRooted = localStorage.getItem(ROOT_ENABLED_KEY) === "1";
	let modsList = loadJson(MODS_STORE_KEY, []);
	if (!Array.isArray(modsList)) modsList = [];

	let modGroups = loadJson(MOD_GROUPS_KEY, ["General"]);
	if (!Array.isArray(modGroups) || !modGroups.length) modGroups = ["General"];

	let customVfsFiles = loadJson(CUSTOM_VFS_FILES_KEY, {});
	if (!customVfsFiles || typeof customVfsFiles !== "object") customVfsFiles = {};

	const expandedFolders = new Set(["js", "css", "apps"]);
	let selectedTreePath = "js/browser.js";
	let selectedModId = null;

	function persistAll() {
		saveJson(MODS_STORE_KEY, modsList);
		saveJson(MOD_GROUPS_KEY, modGroups);
		saveJson(CUSTOM_VFS_FILES_KEY, customVfsFiles);
	}

	function cleanRelPath(raw) {
		return String(raw || "")
			.trim()
			.replace(/^\/+/, "")
			.replace(/\/+/g, "/");
	}

	function ensureTargetPathExists(rawPath, initialContent) {
		const clean = cleanRelPath(rawPath);
		if (!clean) return "";
		if (!Object.prototype.hasOwnProperty.call(customVfsFiles, clean)) {
			customVfsFiles[clean] = typeof initialContent === "string" ? initialContent : "// Custom BrowOS mod target: " + clean + "\n";
		} else if (typeof initialContent === "string") {
			customVfsFiles[clean] = initialContent;
		}
		const parts = clean.split("/");
		let acc = "";
		for (let i = 0; i < parts.length - 1; i++) {
			acc = acc ? acc + "/" + parts[i] : parts[i];
			expandedFolders.add(acc);
		}
		persistAll();
		return clean;
	}

	// Plain-text 3210123 verification modal (explicitly for UI/intent verification, not real security)
	function requestRootPinVerification(actionLabel, onVerified) {
		const existing = document.getElementById("mmPinVerifyModal");
		if (existing) existing.remove();

		const overlay = document.createElement("div");
		overlay.id = "mmPinVerifyModal";
		overlay.style.cssText =
			"position:fixed;inset:0;z-index:99999;background:rgba(8,10,16,0.68);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;padding:16px;";

		overlay.innerHTML = `
			<div style="width:100%;max-width:350px;background:var(--glass-elevated,rgba(24,26,38,0.94));border:1px solid var(--border-strong,rgba(255,255,255,0.2));border-radius:16px;padding:16px 18px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 50px rgba(0,0,0,0.5);">
				<div style="font-weight:600;font-size:14px;">Verify Root &amp; Mods Action</div>
				<div style="font-size:12px;opacity:0.85;line-height:1.45;">
					Enter verification PIN (<code>3210123</code>) to <strong>${actionLabel}</strong>.
				</div>
				<div style="font-size:11px;padding:6px 9px;border-radius:8px;background:rgba(251,191,36,0.14);border:1px solid rgba(251,191,36,0.34);color:#fcd34d;">
					Note: This plain-text PIN (3210123) is only for accidental-tap verification, not for security.
				</div>
				<input type="text" id="mmVerifyPinInput" placeholder="3210123" autocomplete="off" style="width:100%;padding:8px 10px;border-radius:9px;border:1px solid var(--border-strong);background:var(--glass-input);color:inherit;font-family:monospace;font-size:14px;text-align:center;letter-spacing:0.12em;">
				<div id="mmVerifyPinError" style="font-size:12px;color:#f87171;min-height:16px;"></div>
				<div style="display:flex;justify-content:flex-end;gap:8px;">
					<button type="button" class="mm-btn" id="mmVerifyPinCancel">Cancel</button>
					<button type="button" class="mm-btn primary" id="mmVerifyPinConfirm">Verify</button>
				</div>
			</div>
		`;

		document.body.appendChild(overlay);

		const inp = document.getElementById("mmVerifyPinInput");
		const err = document.getElementById("mmVerifyPinError");
		const cancelBtn = document.getElementById("mmVerifyPinCancel");
		const confirmBtn = document.getElementById("mmVerifyPinConfirm");

		function closeModal() {
			overlay.remove();
		}

		function submitPin() {
			if (inp.value.trim() !== VERIFICATION_PIN) {
				err.textContent = "Incorrect verification PIN (expected 3210123).";
				inp.focus();
				return;
			}
			closeModal();
			onVerified();
		}

		cancelBtn.addEventListener("click", closeModal);
		confirmBtn.addEventListener("click", submitPin);
		inp.addEventListener("keydown", (e) => {
			if (e.key === "Enter") {
				e.preventDefault();
				submitPin();
			} else if (e.key === "Escape") {
				closeModal();
			}
		});
		setTimeout(() => inp.focus(), 30);
	}

	const ASCII_BANNERS = {
		rooting: [
			" ____   ___   ___ _____ ___ _   _  ____ ",
			"|  _ \\ / _ \\ / _ \\_   _|_ _| \\ | |/ ___|",
			"| |_) | | | | | | || |  | ||  \\| | |  _ ",
			"|  _ <| |_| | |_| || |  | || |\\  | |_| |",
			"|_| \\_\\\\___/ \\___/ |_| |___|_| \\_|\\____|",
		].join("\n"),
		patching: [
			" ____   _  _____ ____ _   _ ___ _   _  ____ ",
			"|  _ \\ / \\|_   _/ ___| | | |_ _| \\ | |/ ___|",
			"| |_) / _ \\ | || |   | |_| || ||  \\| | |  _ ",
			"|  __/ ___ \\| || |___|  _  || || |\\  | |_| |",
			"|_| /_/   \\_\\_| \\____|_| |_|___|_| \\_|\\____|",
		].join("\n"),
	};

	function runFigletRebootSequence(mode, lines) {
		const targetDoc = (function () {
			try {
				if (window.parent && window.parent !== window && window.parent.document) {
					return window.parent.document;
				}
			} catch (e) {}
			return document;
		})();

		const targetWin = targetDoc.defaultView || window;

		const overlay = targetDoc.createElement("div");
		overlay.style.cssText =
			"position:fixed;inset:0;z-index:999999;background:#050608;color:#4ade80;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;display:flex;flex-direction:column;justify-content:center;padding:28px;box-sizing:border-box;overflow:hidden;";

		const bannerPre = targetDoc.createElement("pre");
		bannerPre.style.cssText =
			"margin:0 0 18px;font-size:clamp(9px,2.1vw,15px);line-height:1.15;color:#a855f7;text-shadow:0 0 18px rgba(168,85,247,0.45);overflow-x:auto;";
		bannerPre.textContent = mode === "root" ? ASCII_BANNERS.rooting : ASCII_BANNERS.patching;

		const logBox = targetDoc.createElement("div");
		logBox.style.cssText =
			"display:flex;flex-direction:column;gap:6px;font-size:13px;line-height:1.45;max-width:680px;";

		overlay.append(bannerPre, logBox);
		targetDoc.body.appendChild(overlay);

		let step = 0;
		function nextLog() {
			if (step < lines.length) {
				const row = targetDoc.createElement("div");
				row.textContent = lines[step];
				if (lines[step].startsWith("[WARN]")) row.style.color = "#fbbf24";
				else if (lines[step].startsWith("[BOOT]")) row.style.color = "#38bdf8";
				logBox.appendChild(row);
				step++;
				setTimeout(nextLog, 320);
			} else {
				setTimeout(() => {
					targetWin.location.reload();
				}, 550);
			}
		}
		nextLog();
	}

	function getKnownSystemPaths() {
		const basePaths = [
			"index.html",
			"sw.js",
			"manifest.webmanifest",
			"css/base.css",
			"css/taskbar.css",
			"css/windows.css",
			"css/settings.css",
			"js/main.js",
			"js/os-api.js",
			"js/taskbar.js",
			"js/browser.js",
			"js/clock-app.js",
			"js/profiles.js",
			"js/builtin-updates.js",
			"apps/terminal/app.js",
			"apps/codeeditor/codeeditor.js",
			"apps/browchat/app.js",
			"apps/modmanager/app.js",
		];

		const allSet = new Set(basePaths);
		Object.keys(customVfsFiles).forEach((p) => {
			if (cleanRelPath(p)) allSet.add(cleanRelPath(p));
		});
		modsList.forEach((m) => {
			if (m && m.path) allSet.add(cleanRelPath(m.path));
		});
		return Array.from(allSet).sort();
	}

	function buildFolderTree(paths) {
		const root = { name: "/", path: "/", type: "folder", children: {} };
		paths.forEach((fullPath) => {
			const parts = fullPath.split("/").filter(Boolean);
			let cursor = root;
			let acc = "";
			for (let i = 0; i < parts.length; i++) {
				const part = parts[i];
				acc = acc ? acc + "/" + part : part;
				const isFile = i === parts.length - 1;
				if (!cursor.children[part]) {
					cursor.children[part] = {
						name: part,
						path: acc,
						type: isFile ? "file" : "folder",
						children: {},
					};
				}
				cursor = cursor.children[part];
			}
		});
		return root;
	}

	const rootBadge = document.getElementById("mmRootBadge");
	const rootToggleBtn = document.getElementById("mmRootToggleBtn");
	const treeFilterInput = document.getElementById("mmTreeFilter");
	const treeContainer = document.getElementById("mmTreeContainer");
	const groupsContainer = document.getElementById("mmGroupsContainer");
	const modsCountLabel = document.getElementById("mmModsCountLabel");
	const modsListEl = document.getElementById("mmModsList");
	const editorTitleEl = document.getElementById("mmEditorTitle");
	const modNameInput = document.getElementById("mmModNameInput");
	const modTargetInput = document.getElementById("mmModTargetInput");
	const modGroupSelect = document.getElementById("mmModGroupSelect");
	const modCodeInput = document.getElementById("mmModCodeInput");

	function renderTree() {
		const filter = (treeFilterInput.value || "").trim().toLowerCase();
		const paths = getKnownSystemPaths().filter((p) => !filter || p.toLowerCase().includes(filter));
		const treeRoot = buildFolderTree(paths);
		treeContainer.innerHTML = "";

		function walk(node, depth) {
			const entries = Object.values(node.children).sort((a, b) => {
				if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
				return a.name.localeCompare(b.name);
			});

			entries.forEach((child) => {
				const row = document.createElement("div");
				row.className = "mm-tree-row" + (child.type === "file" && selectedTreePath === child.path ? " selected" : "");
				row.style.paddingLeft = (depth * 14 + 8) + "px";

				if (child.type === "folder") {
					const isOpen = Boolean(filter) || expandedFolders.has(child.path);
					const arrow = document.createElement("span");
					arrow.className = "mm-tree-arrow";
					arrow.textContent = isOpen ? "▾" : "▸";

					const label = document.createElement("span");
					label.textContent = "📁 " + child.name;

					row.append(arrow, label);
					row.addEventListener("click", (e) => {
						e.stopPropagation();
						if (expandedFolders.has(child.path)) {
							expandedFolders.delete(child.path);
						} else {
							expandedFolders.add(child.path);
						}
						renderTree();
					});
					treeContainer.appendChild(row);

					if (isOpen) {
						walk(child, depth + 1);
					}
				} else {
					const spacer = document.createElement("span");
					spacer.className = "mm-tree-arrow";

					const label = document.createElement("span");
					label.textContent = "📄 " + child.name;

					row.append(spacer, label);
					row.addEventListener("click", (e) => {
						e.stopPropagation();
						selectedTreePath = child.path;
						modTargetInput.value = child.path;
						renderTree();
					});
					treeContainer.appendChild(row);
				}
			});
		}

		walk(treeRoot, 0);
	}

	function renderGroups() {
		groupsContainer.innerHTML = "";
		modGroupSelect.innerHTML = "";

		modGroups.forEach((grp) => {
			const opt = document.createElement("option");
			opt.value = grp;
			opt.textContent = grp;
			modGroupSelect.appendChild(opt);

			const groupMods = modsList.filter((m) => (m.group || "General") === grp);
			const allEnabled = groupMods.length > 0 && groupMods.every((m) => m.enabled);

			const pill = document.createElement("label");
			pill.className = "mm-group-pill" + (allEnabled ? " active" : "");

			const cb = document.createElement("input");
			cb.type = "checkbox";
			cb.checked = allEnabled;
			cb.disabled = groupMods.length === 0;
			cb.addEventListener("change", () => {
				modsList.forEach((m) => {
					if ((m.group || "General") === grp) {
						m.enabled = cb.checked;
					}
				});
				persistAll();
				renderAll();
			});

			const span = document.createElement("span");
			span.textContent = `${grp} (${groupMods.length})`;
			pill.append(cb, span);
			groupsContainer.appendChild(pill);
		});
	}

	function renderMods() {
		modsCountLabel.textContent = `Installed Mods (${modsList.length})`;
		modsListEl.innerHTML = "";

		if (!modsList.length) {
			const empty = document.createElement("div");
			empty.className = "mm-hint";
			empty.textContent = "No mods installed yet. Create one below or import a .browmod file.";
			modsListEl.appendChild(empty);
			return;
		}

		modsList.forEach((mod) => {
			const row = document.createElement("div");
			row.className = "mm-mod-row";

			const label = document.createElement("label");
			label.className = "mm-mod-label";

			const cb = document.createElement("input");
			cb.type = "checkbox";
			cb.checked = Boolean(mod.enabled);
			cb.addEventListener("change", () => {
				mod.enabled = cb.checked;
				persistAll();
				renderGroups();
			});

			const meta = document.createElement("div");
			meta.className = "mm-mod-meta";

			const nameEl = document.createElement("span");
			nameEl.className = "mm-mod-name";
			nameEl.textContent = `${mod.name} [${mod.group || "General"}]`;

			const subEl = document.createElement("span");
			subEl.className = "mm-mod-sub";
			subEl.textContent = `Target: ${mod.path}`;

			meta.append(nameEl, subEl);
			label.append(cb, meta);

			const actions = document.createElement("div");
			actions.className = "mm-mod-actions";

			const editBtn = document.createElement("button");
			editBtn.type = "button";
			editBtn.className = "mm-btn";
			editBtn.textContent = "Edit";
			editBtn.addEventListener("click", () => {
				selectedModId = mod.id;
				editorTitleEl.textContent = "Edit Mod: " + mod.name;
				modNameInput.value = mod.name;
				modTargetInput.value = mod.path;
				modGroupSelect.value = mod.group || "General";
				modCodeInput.value = mod.content || "";
			});

			const delBtn = document.createElement("button");
			delBtn.type = "button";
			delBtn.className = "mm-btn danger";
			delBtn.textContent = "Delete";
			delBtn.addEventListener("click", () => {
				modsList = modsList.filter((m) => m.id !== mod.id);
				if (selectedModId === mod.id) {
					resetEditor();
				}
				persistAll();
				renderAll();
			});

			actions.append(editBtn, delBtn);
			row.append(label, actions);
			modsListEl.appendChild(row);
		});
	}

	function resetEditor() {
		selectedModId = null;
		editorTitleEl.textContent = "Create New Mod";
		modNameInput.value = "";
		modTargetInput.value = selectedTreePath || "apps/custom/mod.js";
		modCodeInput.value = "";
	}

	function renderAll() {
		rootBadge.textContent = isRooted ? "ROOTED" : "LOCKED";
		rootBadge.classList.toggle("rooted", isRooted);
		rootToggleBtn.textContent = isRooted ? "Unroot System" : "Root BrowOS";
		renderTree();
		renderGroups();
		renderMods();
	}

	treeFilterInput.addEventListener("input", renderTree);

	rootToggleBtn.addEventListener("click", () => {
		const nextState = !isRooted;
		requestRootPinVerification(nextState ? "Root BrowOS" : "Unroot BrowOS", () => {
			isRooted = nextState;
			localStorage.setItem(ROOT_ENABLED_KEY, isRooted ? "1" : "0");
			runFigletRebootSequence("root", [
				"[OK] Plain-text verification PIN (3210123) confirmed.",
				isRooted ? "[OK] Unlocking BrowOS system partition..." : "[OK] Locking BrowOS system partition...",
				"[OK] Updating kernel boot flags...",
				"[OK] Syncing virtual file table...",
				"[BOOT] Rebooting BrowOS...",
			]);
		});
	});

	document.getElementById("mmPatchRebootBtn").addEventListener("click", () => {
		requestRootPinVerification("Patch & Reboot BrowOS", () => {
			if (!isRooted) {
				isRooted = true;
				localStorage.setItem(ROOT_ENABLED_KEY, "1");
			}
			const enabledCount = modsList.filter((m) => m.enabled).length;
			runFigletRebootSequence("patching", [
				"[OK] Plain-text verification PIN (3210123) confirmed.",
				"[OK] Mounting /system read-write...",
				"[OK] Verifying " + enabledCount + " active mod(s) across " + modGroups.length + " group(s)...",
				"[OK] Rebuilding BrowOS runtime hooks...",
				"[BOOT] Patch complete. Rebooting BrowOS...",
			]);
		});
	});

	document.getElementById("mmNewModBtn").addEventListener("click", resetEditor);
	document.getElementById("mmResetEditorBtn").addEventListener("click", resetEditor);

	document.getElementById("mmNewGroupBtn").addEventListener("click", () => {
		const raw = prompt("New Mod Group name:");
		const clean = String(raw || "").trim();
		if (clean && !modGroups.includes(clean)) {
			modGroups.push(clean);
			persistAll();
			renderGroups();
			modGroupSelect.value = clean;
		}
	});

	document.getElementById("mmSaveModBtn").addEventListener("click", () => {
		const name = modNameInput.value.trim();
		const rawTarget = modTargetInput.value.trim();
		const group = modGroupSelect.value || "General";
		const content = modCodeInput.value;

		if (!name || !rawTarget) return;

		const targetPath = ensureTargetPathExists(rawTarget, content);
		selectedTreePath = targetPath;

		if (selectedModId) {
			const existing = modsList.find((m) => m.id === selectedModId);
			if (existing) {
				existing.name = name;
				existing.path = targetPath;
				existing.group = group;
				existing.content = content;
			}
		} else {
			const newId = "mod-" + Date.now();
			modsList.push({
				id: newId,
				name: name,
				path: targetPath,
				group: group,
				content: content,
				enabled: true,
			});
			selectedModId = newId;
		}

		persistAll();
		renderAll();
	});

	document.getElementById("mmExportBtn").addEventListener("click", () => {
		const payload = {
			format: "browmod",
			version: 1,
			exportedAt: new Date().toISOString(),
			mods: modsList.map((m) => ({
				name: m.name,
				filepath: m.path,
				contents: m.content,
				group: m.group || "General",
				enabled: Boolean(m.enabled),
			})),
		};
		const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = "pack-" + Date.now() + ".browmod";
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1500);
	});

	const importInput = document.getElementById("mmImportInput");
	document.getElementById("mmImportBtn").addEventListener("click", () => importInput.click());
	importInput.addEventListener("change", async () => {
		const file = importInput.files && importInput.files[0];
		importInput.value = "";
		if (!file) return;
		try {
			const parsed = JSON.parse(await file.text());
			const incoming = Array.isArray(parsed.mods) ? parsed.mods : Array.isArray(parsed) ? parsed : [parsed];
			incoming.forEach((item) => {
				if (!item || !item.name) return;
				const fp = ensureTargetPathExists(item.filepath || item.path || "apps/imported/mod.js", item.contents || item.content || "");
				const grp = item.group || "General";
				if (!modGroups.includes(grp)) modGroups.push(grp);
				modsList.push({
					id: "mod-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
					name: item.name,
					path: fp,
					group: grp,
					content: item.contents || item.content || "",
					enabled: item.enabled !== false,
				});
			});
			persistAll();
			renderAll();
		} catch (e) {
			alert("Invalid .browmod file.");
		}
	});

	modTargetInput.value = selectedTreePath;
	renderAll();
})();
