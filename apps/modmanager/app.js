// BrowOS Root & Mod Manager — Fixed Collapsible Folder Tree, Mod Groups, .browmod Import/Export & ASCII Patching Reboot

(function () {
	const ROOT_ENABLED_KEY = "browos-root-enabled";
	const MODS_STORE_KEY = "browos-mods-v2";
	const MOD_GROUPS_KEY = "browos-mod-groups-v1";
	const CUSTOM_VFS_FILES_KEY = "browos-mod-custom-files-v1";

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

	// Persistent folder open/collapsed state so re-renders never break folder minimization
	const expandedFolders = new Set(["/", "js", "css", "apps"]);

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

	// Automatically ensures target file & its parent folders exist in the virtual mod tree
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

	// Execute enabled JS/CSS mods on boot if rooted
	function applyActiveModsOnBoot() {
		if (!isRooted) return;
		modsList.forEach((mod) => {
			if (!mod || !mod.enabled || !mod.content) return;
			const target = cleanRelPath(mod.path);
			if (target.endsWith(".css")) {
				const st = document.createElement("style");
				st.dataset.browmodId = mod.id;
				st.textContent = mod.content;
				document.head.appendChild(st);
			} else if (target.endsWith(".js")) {
				try {
					new Function(mod.content)();
				} catch (err) {
					console.warn("[BrowMod] Error in " + mod.name + ":", err);
				}
			}
		});
	}

	applyActiveModsOnBoot();

	// ============================================================================
	// Figlet ASCII Art Rooting & Patching Screen + Auto-Reboot
	// ============================================================================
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
		const overlay = document.createElement("div");
		overlay.style.cssText =
			"position:fixed;inset:0;z-index:999999;background:#050608;color:#4ade80;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;display:flex;flex-direction:column;justify-content:center;padding:28px;box-sizing:border-box;overflow:hidden;";

		const bannerPre = document.createElement("pre");
		bannerPre.style.cssText =
			"margin:0 0 18px;font-size:clamp(9px,2.1vw,15px);line-height:1.15;color:#a855f7;text-shadow:0 0 18px rgba(168,85,247,0.45);overflow-x:auto;";
		bannerPre.textContent = mode === "root" ? ASCII_BANNERS.rooting : ASCII_BANNERS.patching;

		const logBox = document.createElement("div");
		logBox.style.cssText =
			"display:flex;flex-direction:column;gap:6px;font-size:13px;line-height:1.45;max-width:680px;";

		overlay.append(bannerPre, logBox);
		document.body.appendChild(overlay);

		let step = 0;
		function nextLog() {
			if (step < lines.length) {
				const row = document.createElement("div");
				row.textContent = lines[step];
				if (lines[step].startsWith("[WARN]")) row.style.color = "#fbbf24";
				else if (lines[step].startsWith("[BOOT]")) row.style.color = "#38bdf8";
				logBox.appendChild(row);
				step++;
				setTimeout(nextLog, 320);
			} else {
				setTimeout(() => {
					location.reload();
				}, 550);
			}
		}
		nextLog();
	}

	// ============================================================================
	// Build Collapsible Folder Tree Data
	// ============================================================================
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

	// ============================================================================
	// Root & Mod Manager Window UI
	// ============================================================================
	function createOrOpenModManagerWindow() {
		let win = document.getElementById("modManagerWindow");
		if (!win) {
			win = document.createElement("div");
			win.id = "modManagerWindow";
			win.className = "app-window";
			win.dataset.appId = "modmanager";
			win.dataset.appName = "Root & Mods";
			win.dataset.appIcon = "icons/settings-icon.png";
			win.style.cssText = "width:760px;height:520px;top:60px;left:110px;";

			win.innerHTML = `
				<div class="window-header">
					<div class="window-title">
						<img src="icons/settings-icon.png" alt="">
						<span>Root &amp; Mod Manager</span>
					</div>
					<div class="window-controls">
						<button class="window-minimize">—</button>
						<button class="window-close">×</button>
					</div>
				</div>
				<div id="bosModManagerBody" style="display:flex;height:calc(100% - 46px);overflow:hidden;font-size:13px;"></div>
			`;
			document.querySelector(".desktop-shell").appendChild(win);
		}

		win.classList.add("show");
		win.classList.remove("minimized");
		win.dataset.running = "1";
		renderModManagerUI();
	}

	let selectedTreePath = "js/browser.js";
	let selectedModId = null;

	function renderModManagerUI() {
		const container = document.getElementById("bosModManagerBody");
		if (!container) return;

		container.innerHTML = `
			<!-- Left: Collapsible System & Mod File Tree -->
			<div style="width:245px;min-width:200px;border-right:1px solid rgba(255,255,255,0.12);display:flex;flex-direction:column;background:rgba(0,0,0,0.2);">
				<div style="padding:10px 12px;border-bottom:1px solid rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:space-between;font-weight:600;">
					<span>System Tree</span>
					<span style="font-size:11px;padding:2px 7px;border-radius:999px;background:${isRooted ? "rgba(74,222,128,0.2)" : "rgba(248,113,113,0.2)"};color:${isRooted ? "#4ade80" : "#fca5a5"};">
						${isRooted ? "ROOTED" : "LOCKED"}
					</span>
				</div>
				<div id="bosModTreeContainer" style="flex:1;overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:2px;"></div>
				<div style="padding:8px 10px;border-top:1px solid rgba(255,255,255,0.1);display:flex;gap:6px;">
					<button type="button" id="bosRootToggleBtn" class="app-button" style="flex:1;">
						${isRooted ? "Unroot System" : "Root BrowOS"}
					</button>
				</div>
			</div>

			<!-- Right: Mod Groups, Mod Editor & .browmod Import/Export -->
			<div style="flex:1;min-width:0;display:flex;flex-direction:column;overflow-y:auto;padding:12px 14px;gap:12px;">
				<!-- Top Toolbar: Groups + .browmod Import/Export + Apply Patch -->
				<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.1);">
					<div style="display:flex;flex-wrap:wrap;gap:6px;">
						<button type="button" class="app-button" id="bosNewModBtn">+ New Mod</button>
						<button type="button" class="app-button" id="bosNewGroupBtn">+ Group</button>
						<button type="button" class="app-button" id="bosExportBrowmodBtn">Export .browmod</button>
						<button type="button" class="app-button" id="bosImportBrowmodBtn">Import .browmod</button>
						<input type="file" id="bosImportBrowmodInput" accept=".browmod,.json,application/json" hidden>
					</div>
					<button type="button" class="app-button" id="bosPatchRebootBtn" style="background:var(--accent,#2196f3);color:#fff;border:none;font-weight:600;">
						Patch &amp; Reboot
					</button>
				</div>

				<!-- Mod Groups Strip (Enable/Disable Multiple Mods with One Switch) -->
				<div>
					<div style="font-size:11.5px;font-weight:600;opacity:0.75;margin-bottom:6px;">MOD GROUPS (ONE-CLICK BATCH TOGGLE)</div>
					<div id="bosModGroupsList" style="display:flex;flex-wrap:wrap;gap:8px;"></div>
				</div>

				<!-- Mods List -->
				<div>
					<div style="font-size:11.5px;font-weight:600;opacity:0.75;margin-bottom:6px;">INSTALLED MODS (${modsList.length})</div>
					<div id="bosInstalledModsList" style="display:flex;flex-direction:column;gap:6px;"></div>
				</div>

				<!-- Mod Editor -->
				<div style="display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.04);">
					<div style="font-weight:600;font-size:12.5px;" id="bosModEditorHeading">${selectedModId ? "Edit Mod" : "Create New Mod"}</div>
					<div style="display:flex;flex-wrap:wrap;gap:6px;">
						<input type="text" id="bosModNameInput" placeholder="Mod name" style="flex:1;min-width:120px;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.18);background:rgba(0,0,0,0.3);color:inherit;">
						<input type="text" id="bosModTargetInput" value="${selectedTreePath}" placeholder="Target path (creates if missing)" style="flex:1.3;min-width:150px;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.18);background:rgba(0,0,0,0.3);color:inherit;">
						<select id="bosModGroupSelect" style="padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.18);background:rgba(0,0,0,0.3);color:inherit;"></select>
					</div>
					<textarea id="bosModCodeInput" rows="6" placeholder="Write JS or CSS patch code..." style="width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:rgba(0,0,0,0.35);color:inherit;font-family:monospace;font-size:12px;"></textarea>
					<div style="display:flex;justify-content:flex-end;gap:8px;">
						<button type="button" class="app-button" id="bosSaveModBtn" style="background:var(--accent,#2196f3);color:#fff;border:none;">Save Mod</button>
					</div>
				</div>
			</div>
		`;

		// Render Collapsible Folder Tree
		const treeContainer = document.getElementById("bosModTreeContainer");
		const treeRoot = buildFolderTree(getKnownSystemPaths());

		function renderTreeNode(node, depth) {
			const entries = Object.values(node.children).sort((a, b) => {
				if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
				return a.name.localeCompare(b.name);
			});

			entries.forEach((child) => {
				const row = document.createElement("div");
				row.style.cssText =
					"display:flex;align-items:center;gap:5px;padding:4px 6px;padding-left:" +
					(depth * 14 + 6) +
					"px;border-radius:6px;cursor:pointer;user-select:none;font-size:12px;" +
					(child.type === "file" && selectedTreePath === child.path ? "background:rgba(33,150,243,0.28);font-weight:600;" : "");

				if (child.type === "folder") {
					const isOpen = expandedFolders.has(child.path);
					row.innerHTML = `<span style="width:12px;display:inline-block;opacity:0.75;">${isOpen ? "▾" : "▸"}</span><span>📁 ${child.name}</span>`;
					row.addEventListener("click", (e) => {
						e.stopPropagation();
						if (expandedFolders.has(child.path)) {
							expandedFolders.delete(child.path);
						} else {
							expandedFolders.add(child.path);
						}
						renderModManagerUI();
					});
					treeContainer.appendChild(row);
					if (isOpen) {
						renderTreeNode(child, depth + 1);
					}
				} else {
					row.innerHTML = `<span style="width:12px;display:inline-block;"></span><span>📄 ${child.name}</span>`;
					row.addEventListener("click", (e) => {
						e.stopPropagation();
						selectedTreePath = child.path;
						const targetInp = document.getElementById("bosModTargetInput");
						if (targetInp) targetInp.value = child.path;
						renderModManagerUI();
					});
					treeContainer.appendChild(row);
				}
			});
		}

		renderTreeNode(treeRoot, 0);

		// Render Mod Groups
		const groupsWrap = document.getElementById("bosModGroupsList");
		const groupSel = document.getElementById("bosModGroupSelect");
		groupSel.innerHTML = "";

		modGroups.forEach((grp) => {
			const opt = document.createElement("option");
			opt.value = grp;
			opt.textContent = grp;
			groupSel.appendChild(opt);

			const groupMods = modsList.filter((m) => (m.group || "General") === grp);
			const allEnabled = groupMods.length > 0 && groupMods.every((m) => m.enabled);

			const pill = document.createElement("label");
			pill.style.cssText =
				"display:inline-flex;align-items:center;gap:7px;padding:5px 10px;border-radius:999px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);cursor:pointer;font-size:12px;";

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
				renderModManagerUI();
			});

			const lbl = document.createElement("span");
			lbl.textContent = `${grp} (${groupMods.length})`;
			pill.append(cb, lbl);
			groupsWrap.appendChild(pill);
		});

		// Render Installed Mods
		const modsWrap = document.getElementById("bosInstalledModsList");
		if (!modsList.length) {
			modsWrap.innerHTML = `<div style="opacity:0.65;font-size:12px;padding:6px 0;">No mods created yet.</div>`;
		} else {
			modsList.forEach((mod) => {
				const row = document.createElement("div");
				row.style.cssText =
					"display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);";

				const left = document.createElement("label");
				left.style.cssText = "display:flex;align-items:center;gap:8px;flex:1;min-width:0;cursor:pointer;";
				const cb = document.createElement("input");
				cb.type = "checkbox";
				cb.checked = Boolean(mod.enabled);
				cb.addEventListener("change", () => {
					mod.enabled = cb.checked;
					persistAll();
				});

				const meta = document.createElement("div");
				meta.style.cssText = "min-width:0;display:flex;flex-direction:column;";
				meta.innerHTML = `<span style="font-weight:600;">${mod.name} <span style="opacity:0.6;font-weight:400;">[${mod.group || "General"}]</span></span><span style="font-size:11px;opacity:0.68;">Target: ${mod.path}</span>`;
				left.append(cb, meta);

				const right = document.createElement("div");
				right.style.cssText = "display:flex;gap:5px;";

				const editBtn = document.createElement("button");
				editBtn.type = "button";
				editBtn.className = "app-button";
				editBtn.textContent = "Edit";
				editBtn.addEventListener("click", () => {
					selectedModId = mod.id;
					document.getElementById("bosModEditorHeading").textContent = "Edit Mod: " + mod.name;
					document.getElementById("bosModNameInput").value = mod.name;
					document.getElementById("bosModTargetInput").value = mod.path;
					document.getElementById("bosModGroupSelect").value = mod.group || "General";
					document.getElementById("bosModCodeInput").value = mod.content || "";
				});

				const delBtn = document.createElement("button");
				delBtn.type = "button";
				delBtn.className = "app-button";
				delBtn.style.color = "#f87171";
				delBtn.textContent = "×";
				delBtn.addEventListener("click", () => {
					modsList = modsList.filter((m) => m.id !== mod.id);
					if (selectedModId === mod.id) selectedModId = null;
					persistAll();
					renderModManagerUI();
				});

				right.append(editBtn, delBtn);
				row.append(left, right);
				modsWrap.appendChild(row);
			});
		}

		// Populate editor if an existing mod is selected
		if (selectedModId) {
			const activeMod = modsList.find((m) => m.id === selectedModId);
			if (activeMod) {
				document.getElementById("bosModNameInput").value = activeMod.name;
				document.getElementById("bosModTargetInput").value = activeMod.path;
				document.getElementById("bosModGroupSelect").value = activeMod.group || "General";
				document.getElementById("bosModCodeInput").value = activeMod.content || "";
			}
		}

		// Button Wiring
		document.getElementById("bosRootToggleBtn").onclick = () => {
			isRooted = !isRooted;
			localStorage.setItem(ROOT_ENABLED_KEY, isRooted ? "1" : "0");
			runFigletRebootSequence("root", [
				isRooted ? "[OK] Unlocking BrowOS system partition..." : "[OK] Locking BrowOS system partition...",
				"[OK] Updating kernel boot flags...",
				"[OK] Syncing virtual file table...",
				"[BOOT] Rebooting BrowOS...",
			]);
		};

		document.getElementById("bosPatchRebootBtn").onclick = () => {
			if (!isRooted) {
				isRooted = true;
				localStorage.setItem(ROOT_ENABLED_KEY, "1");
			}
			const enabledCount = modsList.filter((m) => m.enabled).length;
			runFigletRebootSequence("patching", [
				"[OK] Mounting /system read-write...",
				"[OK] Verifying " + enabledCount + " active mod(s) across " + modGroups.length + " group(s)...",
				"[OK] Rebuilding BrowOS runtime hooks...",
				"[BOOT] Patch complete. Rebooting BrowOS...",
			]);
		};

		document.getElementById("bosNewModBtn").onclick = () => {
			selectedModId = null;
			document.getElementById("bosModEditorHeading").textContent = "Create New Mod";
			document.getElementById("bosModNameInput").value = "";
			document.getElementById("bosModTargetInput").value = selectedTreePath || "apps/custom/mod.js";
			document.getElementById("bosModCodeInput").value = "";
		};

		document.getElementById("bosNewGroupBtn").onclick = () => {
			const name = prompt("New Mod Group name:");
			const clean = String(name || "").trim();
			if (clean && !modGroups.includes(clean)) {
				modGroups.push(clean);
				persistAll();
				renderModManagerUI();
			}
		};

		document.getElementById("bosSaveModBtn").onclick = () => {
			const name = document.getElementById("bosModNameInput").value.trim();
			const rawTarget = document.getElementById("bosModTargetInput").value.trim();
			const group = document.getElementById("bosModGroupSelect").value || "General";
			const content = document.getElementById("bosModCodeInput").value;

			if (!name || !rawTarget) return;

			// Automatically creates target file & missing parent folders in the tree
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
			renderModManagerUI();
		};

		// Export to .browmod (name, filepath, contents)
		document.getElementById("bosExportBrowmodBtn").onclick = () => {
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
		};

		// Import .browmod
		const importInput = document.getElementById("bosImportBrowmodInput");
		document.getElementById("bosImportBrowmodBtn").onclick = () => importInput.click();
		importInput.onchange = async () => {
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
				renderModManagerUI();
			} catch (e) {
				alert("Invalid .browmod file.");
			}
		};
	}

	// Expose launcher for Start Menu / Apps / Settings
	window.openModManager = createOrOpenModManagerWindow;
	document.addEventListener("click", (e) => {
		const trigger = e.target.closest('[data-app="modmanager"], [data-window="modManagerWindow"]');
		if (trigger) {
			e.preventDefault();
			createOrOpenModManagerWindow();
		}
	});
})();
