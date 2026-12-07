/* =========================================================
   VeriSight AI : analyzer.js
   Analyze page: tabs, drag and drop, file checks, previews,
   text mode, and the analyzing / result pop-up.
   (User, theme, sidebar and menus live in app-shell.js)

   BACKEND LATER: look for "TODO (backend)" below. The upload
   and the detection result are the only parts to connect.
   ========================================================= */

(() => {
    "use strict";

    const { $, el, showToast } = window.VeriSight;

    /* =====================================================
       1. SETTINGS  (change formats and limits here)
       ===================================================== */

    const TYPES = {
        image: {
            noun: "image",
            exts: ["jpg", "jpeg", "png", "webp"],
            maxMB: 20
        },
        video: {
            noun: "video",
            exts: ["mp4", "mov", "avi", "webm", "mkv"],
            maxMB: 100
        },
        audio: {
            noun: "audio file",
            exts: ["mp3", "wav", "m4a", "ogg", "flac"],
            maxMB: 50
        },
        text: {
            noun: "document",
            exts: ["txt", "pdf", "docx"],
            maxMB: 10,
            minChars: 50,
            maxChars: 10000
        }
    };

    const STEPS = [
        "Uploading your content",
        "Scanning patterns and textures",
        "Checking metadata",
        "Building your report"
    ];

    /* =====================================================
       2. STATE AND ELEMENTS
       ===================================================== */

    const state = {
        type: "image",
        file: null,
        previewUrl: "",
        running: false,
        runId: 0 // changes on every run and every cancel, so old runs can tell they were cancelled
    };

    const tabs = Array.from(document.querySelectorAll(".tab"));
    const dropzone = $("#dropzone");
    const fileInput = $("#fileInput");
    const textInput = $("#textInput");
    const analyzeBtn = $("#analyzeBtn");
    const dialog = $("#analysisDialog");

    const views = { empty: $("#dzEmpty"), file: $("#dzFile"), text: $("#dzText") };

    /* =====================================================
       3. SMALL HELPERS
       ===================================================== */

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    function formatSize(bytes) {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    function getExt(name) {
        const dot = name.lastIndexOf(".");
        return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
    }

    const formatList = (type) => TYPES[type].exts.map((e) => e.toUpperCase()).join(", ");

    function setError(message) {
        $("#uploadError").textContent = message || "";
        dropzone.classList.toggle("has-error", Boolean(message));
    }

    /* =====================================================
       4. CHECKING A FILE
       ===================================================== */

    // Returns an error message, or "" when the file is fine
    function validateFile(file, type) {
        const rules = TYPES[type];

        if (!rules.exts.includes(getExt(file.name))) {
            return `That file type isn't supported. Use ${formatList(type)}.`;
        }
        if (file.size === 0) {
            return "That file is empty. Choose another one.";
        }
        if (file.size > rules.maxMB * 1024 * 1024) {
            return `That file is too large (${formatSize(file.size)}). The limit is ${rules.maxMB} MB.`;
        }
        return "";
    }

    /* =====================================================
       5. SHOWING THE RIGHT VIEW
       ===================================================== */

    function previewFor(file, type) {
        const box = $("#filePreview");
        box.className = "file-preview";
        box.replaceChildren();

        const glyph = (icon) => box.appendChild(el("i", `${icon} file-glyph`));

        if (type === "image") {
            const img = document.createElement("img");
            img.alt = `Preview of ${file.name}`;
            img.src = state.previewUrl;
            box.appendChild(img);
        } else if (type === "video") {
            const video = document.createElement("video");
            video.src = state.previewUrl;
            video.muted = true;
            video.controls = true;
            video.preload = "metadata";
            box.appendChild(video);
        } else if (type === "audio") {
            box.classList.add("is-audio");
            glyph("fa-solid fa-wave-square");
            const audio = document.createElement("audio");
            audio.src = state.previewUrl;
            audio.controls = true;
            box.appendChild(audio);
        } else {
            glyph("fa-regular fa-file-lines");
        }
    }

    function render() {
        const type = state.type;
        const rules = TYPES[type];
        const hasFile = Boolean(state.file);
        const isText = type === "text";

        // Which of the three views to show
        views.file.hidden = !hasFile;
        views.text.hidden = hasFile || !isText;
        views.empty.hidden = hasFile || isText;

        // Empty view wording
        $("#dzTitle").textContent = `Drag & Drop your ${rules.noun} here`;
        $("#dzFormats").textContent = `Supported formats: ${formatList(type)}  |  Max size: ${rules.maxMB} MB`;

        // File view details
        if (hasFile) {
            $("#fileName").textContent = state.file.name;
            $("#fileName").title = state.file.name;
            $("#fileMeta").textContent = `${formatSize(state.file.size)}  \u2022  ${getExt(state.file.name).toUpperCase()}`;
        }

        // Text counter
        if (isText) {
            const length = textInput.value.length;
            const counter = $("#textCount");
            counter.textContent = length < rules.minChars
                ? `${length.toLocaleString()} / ${rules.maxChars.toLocaleString()}  \u2022  add at least ${rules.minChars} characters`
                : `${length.toLocaleString()} / ${rules.maxChars.toLocaleString()}`;
            counter.classList.toggle("is-over", length >= rules.maxChars);
        }

        // Analyze button and hint
        const ready = canAnalyze();
        analyzeBtn.disabled = !ready || state.running;
        $("#analyzeHint").textContent = ready
            ? "Ready. Press Analyze Now"
            : isText ? `Paste at least ${rules.minChars} characters or upload a document` : `Choose ${/^[aeiou]/.test(rules.noun) ? "an" : "a"} ${rules.noun} to get started`;

        // Step 1 of "How It Works" turns green once there is content
        $("#stepUpload").classList.toggle("done", ready);
    }

    function canAnalyze() {
        if (state.file) return true;
        if (state.type === "text") return textInput.value.trim().length >= TYPES.text.minChars;
        return false;
    }

    /* =====================================================
       6. CHOOSING, CHANGING AND REMOVING FILES
       ===================================================== */

    function clearFile() {
        if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
        state.file = null;
        state.previewUrl = "";
        fileInput.value = "";
        $("#filePreview").replaceChildren();
    }

    function setFile(file) {
        const problem = validateFile(file, state.type);
        if (problem) {
            setError(problem);
            fileInput.value = "";
            return;
        }

        setError("");
        clearFile();
        state.file = file;
        state.previewUrl = URL.createObjectURL(file);
        previewFor(file, state.type);
        render();
    }

    function openPicker(accept) {
        fileInput.accept = accept || TYPES[state.type].exts.map((e) => `.${e}`).join(",");
        fileInput.click();
    }

    /* =====================================================
       7. TABS
       ===================================================== */

    function setType(type, { focus = false } = {}) {
        if (!Object.hasOwn(TYPES, type)) return;

        if (type !== state.type) {
            clearFile();
            setError("");
        }
        state.type = type;

        tabs.forEach((tab) => {
            const active = tab.dataset.type === type;
            tab.classList.toggle("active", active);
            tab.setAttribute("aria-selected", String(active));
            tab.tabIndex = active ? 0 : -1;
            if (active && focus) tab.focus();
        });
        $("#uploadPanel").setAttribute("aria-labelledby", `tab-${type}`);

        // Remember the tab in the address bar so the link can be shared
        try {
            history.replaceState(null, "", `?type=${type}`);
        } catch (error) { /* ignore (for example when opened from a file) */ }

        render();
    }

    function setupTabs() {
        tabs.forEach((tab, index) => {
            tab.addEventListener("click", () => setType(tab.dataset.type));

            // Arrow keys move between tabs
            tab.addEventListener("keydown", (event) => {
                const keys = { ArrowRight: 1, ArrowLeft: -1 };
                if (!(event.key in keys)) return;
                event.preventDefault();
                const next = tabs[(index + keys[event.key] + tabs.length) % tabs.length];
                setType(next.dataset.type, { focus: true });
            });
        });
    }

    /* =====================================================
       8. DRAG AND DROP, BROWSE BUTTONS
       ===================================================== */

    function setupUpload() {
        // Click anywhere in the empty area, or the buttons
        views.empty.addEventListener("click", () => openPicker());
        $("#chooseBtn").addEventListener("click", (event) => {
            event.stopPropagation(); // avoid opening the picker twice
            openPicker();
        });
        $("#changeBtn").addEventListener("click", () => openPicker());
        $("#removeBtn").addEventListener("click", () => {
            clearFile();
            setError("");
            render();
        });
        $("#docBtn").addEventListener("click", () => openPicker());

        fileInput.addEventListener("change", () => {
            if (fileInput.files[0]) setFile(fileInput.files[0]);
        });

        // Drag over the zone
        ["dragenter", "dragover"].forEach((name) =>
            dropzone.addEventListener(name, (event) => {
                event.preventDefault();
                dropzone.classList.add("is-dragover");
            })
        );
        ["dragleave", "dragend"].forEach((name) =>
            dropzone.addEventListener(name, (event) => {
                // ignore dragleave events fired by child elements
                if (!dropzone.contains(event.relatedTarget)) dropzone.classList.remove("is-dragover");
            })
        );

        dropzone.addEventListener("drop", (event) => {
            event.preventDefault();
            dropzone.classList.remove("is-dragover");

            const files = event.dataTransfer?.files;
            if (!files || !files.length) return;
            if (files.length > 1) showToast("Only one file at a time. Using the first one.");
            setFile(files[0]);
        });

        // A file dropped outside the zone should not open in the browser
        ["dragover", "drop"].forEach((name) =>
            window.addEventListener(name, (event) => {
                if (!dropzone.contains(event.target)) event.preventDefault();
            })
        );

        // Text box
        textInput.maxLength = TYPES.text.maxChars;
        textInput.addEventListener("input", () => {
            setError("");
            render();
        });
    }

    /* =====================================================
       9. ANALYZING + RESULT POP-UP
       ===================================================== */

    function showProgressView() {
        $("#progressView").hidden = false;
        $("#resultView").hidden = true;

        $("#dialogTitle").textContent = `Analyzing your ${TYPES[state.type].noun}...`;
        $("#progressFile").textContent = state.file ? state.file.name : "Pasted text";

        $("#progressSteps").replaceChildren(
            ...STEPS.map((label) => {
                const item = el("li");
                item.append(el("i", "fa-regular fa-circle"), el("span", "", label));
                return item;
            })
        );
        setProgress(0);
    }

    function setProgress(percent) {
        $("#progressFill").style.width = `${percent}%`;
        $("#progressBar").setAttribute("aria-valuenow", Math.round(percent));
    }

    function markStep(index, status) {
        const item = $("#progressSteps").children[index];
        if (!item) return;
        item.className = status;
        item.firstChild.className =
            status === "done" ? "fa-solid fa-circle-check"
            : status === "active" ? "fa-solid fa-circle-notch fa-spin"
            : "fa-regular fa-circle";
    }

    // TODO (backend): replace this fake result with a real request, for example:
    //   const form = new FormData();
    //   if (state.file) form.append("file", state.file); else form.append("text", textInput.value);
    //   form.append("type", state.type);
    //   const response = await fetch("/api/analyze", { method: "POST", body: form, headers: { Authorization: `Bearer ${token}` } });
    //   return await response.json();
    async function detect() {
        await sleep(500);
        const score = Math.round(5 + Math.random() * 92); // chance (in %) that it is AI-generated
        return {
            score,
            metrics: [
                { label: "Pixel and pattern analysis", value: Math.min(99, Math.max(3, score + Math.round(Math.random() * 10 - 5))) },
                { label: "Texture match", value: Math.min(99, Math.max(3, score + Math.round(Math.random() * 14 - 7))) },
                { label: "Metadata signals", value: Math.min(99, Math.max(3, score + Math.round(Math.random() * 20 - 10))) }
            ]
        };
    }

    function verdictFor(score) {
        if (score >= 90) return { label: "AI Generated", tone: "bad", text: "Strong signs that this was created by AI." };
        if (score >= 60) return { label: "Likely AI", tone: "bad", text: "Several signs point to AI-generated content." };
        if (score <= 40) return { label: "Likely Human", tone: "good", text: "This looks like it was made by a person." };
        return { label: "Inconclusive", tone: "warn", text: "The signals are mixed. Try a higher-quality original." };
    }

    function showResult(result) {
        const verdict = verdictFor(result.score);

        $("#progressView").hidden = true;
        $("#resultView").hidden = false;

        $("#resultVerdict").textContent = verdict.label;
        $("#resultText").textContent = `${result.score}% chance this is AI-generated. ${verdict.text}`;
        $("#resultScore").textContent = `${result.score}%`;
        $("#resultRing").className = `result-ring ${verdict.tone === "bad" ? "" : verdict.tone}`;

        $("#resultMetrics").replaceChildren(
            ...result.metrics.map((metric) => {
                const item = el("li");
                const bar = el("div", "bar");
                const fill = el("span");
                fill.style.width = `${metric.value}%`;
                bar.appendChild(fill);
                item.append(el("span", "", metric.label), el("b", "", `${metric.value}%`), bar);
                return item;
            })
        );

        // Animate the ring from empty to the score
        const ring = $("#ringFill");
        ring.style.strokeDashoffset = "326.7";
        requestAnimationFrame(() => requestAnimationFrame(() => {
            ring.style.strokeDashoffset = String(326.7 * (1 - result.score / 100));
        }));
    }

    function cancelRun() {
        state.runId++;          // any run still in progress will stop at its next check
        state.running = false;
        render();
    }

    async function runAnalysis() {
        if (state.running || !canAnalyze()) return;

        const runId = ++state.runId;
        const cancelled = () => runId !== state.runId;

        state.running = true;
        render();
        showProgressView();
        if (!dialog.open) dialog.showModal();

        try {
            for (let i = 0; i < STEPS.length; i++) {
                markStep(i, "active");
                setProgress((i / STEPS.length) * 100 + 5);
                await sleep(i === 0 ? 900 : 800);
                if (cancelled()) return;
                markStep(i, "done");
            }
            setProgress(100);

            const result = await detect();
            if (cancelled()) return;

            showResult(result);
        } catch (error) {
            if (cancelled()) return;
            dialog.close();
            showToast("We couldn't analyze that. Please try again.");
        } finally {
            if (!cancelled()) {
                state.running = false;
                render();
            }
        }
    }

    function resetAll() {
        clearFile();
        textInput.value = "";
        setError("");
        render();
    }

    function setupDialog() {
        analyzeBtn.addEventListener("click", runAnalysis);

        // Cancel button and the Esc key both close the pop-up
        $("#cancelBtn").addEventListener("click", () => dialog.close());

        // Closing while analyzing means cancel
        dialog.addEventListener("close", () => {
            if (state.running) cancelRun();
        });

        $("#againBtn").addEventListener("click", () => {
            dialog.close();
            resetAll();
        });
    }

    /* =====================================================
       10. START
       ===================================================== */

    document.addEventListener("DOMContentLoaded", () => {
        setupTabs();
        setupUpload();
        setupDialog();

        // The dashboard links here with ?type=image / video / audio / text / file
        const requested = new URLSearchParams(window.location.search).get("type");
        setType(Object.hasOwn(TYPES, requested) ? requested : "image");
    });
})();
