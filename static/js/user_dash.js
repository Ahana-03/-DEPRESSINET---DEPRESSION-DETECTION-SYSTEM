// === POPUP SYSTEM ===
function showPopup(message, type = "blue") {
    const container = document.getElementById("popup-container");
    if (!container) return;

    const popup = document.createElement("div");
    popup.className = `popup ${type}`;
    popup.textContent = message;

    container.appendChild(popup);

    // Auto remove after 4s
    setTimeout(() => {
        popup.remove();
    }, 4000);
}

// === THEME TOGGLE ===
const themeToggle = document.getElementById('theme-toggle');
if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark');
        const isDark = document.body.classList.contains('dark');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        showPopup(isDark ? "Dark Mode Enabled" : "Light Mode Enabled", "blue");
    }); 
}
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark') document.body.classList.add('dark');

// === SIDEBAR NAVIGATION ===
const sidebarLinks = document.querySelectorAll('.sidebar-menu a');
const sections = document.querySelectorAll('.section');

sidebarLinks.forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = link.getAttribute('href').substring(1);
        sections.forEach(sec => sec.classList.remove('active'));
        const targetSection = document.getElementById(targetId);
        if (targetSection) targetSection.classList.add('active');
        sidebarLinks.forEach(l => l.classList.remove('active'));
        link.classList.add('active');

        showPopup(`Opened ${targetId.replaceAll("-", " ")}`, "blue");
    });
});

// --- Quick Action buttons navigation ---
document.querySelectorAll('.quick-actions a').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = btn.getAttribute('href').substring(1);
        const targetSection = document.getElementById(targetId);
        if (!targetSection) return;

        document.querySelectorAll('.section').forEach(section => {
            section.classList.remove('active');
        });
        targetSection.classList.add('active');

        document.querySelectorAll('.sidebar-menu a').forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${targetId}`) {
                link.classList.add('active');
            }
        });

        targetSection.scrollIntoView({ behavior: "smooth", block: "start" });
        showPopup(`Navigated to ${targetId.replaceAll("-", " ")}`, "blue");
    });
});

// Default section
document.getElementById('dashboard').classList.add('active');
document.querySelector('a[href="#dashboard"]').classList.add('active');

// === DEPRESSION FORM ===
const depressionForm = document.getElementById("depression-form");

if (depressionForm) {
    depressionForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const formData = new FormData(depressionForm);
        const predictBtn = depressionForm.querySelector(".predict-btn");
        predictBtn.disabled = true;
        predictBtn.textContent = "Analyzing...";
        showPopup("Submitting your assessment...", "blue");

        try {
            const res = await fetch("/predict", { method: "POST", body: formData });
            const data = await res.json();

            if (data.error) {
                showPopup("Something went wrong while processing your request.", "red");
                return;
            }
            showPredictionResult(data.prediction);
            showPopup("Prediction completed successfully!", "green");
        } catch (err) {
            console.error("Prediction request failed:", err);
            showPopup("Server error while predicting.", "red");
        } finally {
            predictBtn.disabled = false;
            predictBtn.textContent = "Predict";
        }
    });
}

function showPredictionResult(prediction) {
    sections.forEach(sec => sec.classList.remove('active'));
    document.getElementById('check-depression-level').classList.add('active');
    sidebarLinks.forEach(a => a.classList.remove('active'));
    document.querySelector('a[href="#check-depression-level"]').classList.add('active');

    const resultModal = document.getElementById('analysis-result');
    const resultBox = document.getElementById('result-box');
    const resultText = document.getElementById('result-text');

    resultBox.classList.remove('success', 'danger');

    if (prediction === 1) {
        resultBox.classList.add('danger');
        resultText.textContent = "⚠ You may be showing signs of depression. Please consult a mental health professional.";
    } else {
        resultBox.classList.add('success');
        resultText.textContent = "😊 You seem to be mentally healthy!";
    }

    resultModal.style.display = "flex";
    setTimeout(() => resultModal.style.display = "none", 8000);
}

// === LOAD TABLE ON PAGE LOAD ===
document.addEventListener("DOMContentLoaded", async () => {
    await loadPredictions();
    showPopup("Welcome back! Dashboard loaded.", "blue");
});

// === LOAD PREDICTIONS TABLE ===
async function loadPredictions() {
    const tableBody = document.querySelector("#predictions-table tbody");
    if (!tableBody) return;
    tableBody.innerHTML = "<tr><td colspan='5'>Loading...</td></tr>";

    try {
        const res = await fetch("/get_predictions");
        if (!res.ok) throw new Error("Response not OK");

        const data = await res.json();
        if (!data.length) {
            tableBody.innerHTML = "<tr><td colspan='5'>No records found</td></tr>";
            showPopup("No previous records found.", "blue");
            return;
        }

        tableBody.innerHTML = "";
        data.forEach(rec => {
            const formData = Object.entries(rec.form_data)
                .map(([k, v]) => `<strong>${k}</strong>: ${v}`)
                .join("<br>");

            const resultColor = rec.result === 1 ? "red" : "green";
            const resultText = rec.result === 1 ? "Depressed" : "Not Depressed";

            const row = document.createElement("tr");
            row.innerHTML = `
                <td>${rec.timestamp}</td>
                <td>${rec.username}</td>
                <td>${formData}</td>
                <td style="color:${resultColor}; font-weight:bold;">${resultText}</td>
                <td>
                    <a href="#check-depression-level" class="edit-btn" data-id="${rec.id}">Edit</a>
                    <button class="delete-btn" data-id="${rec.id}">Delete</button>
                </td>
            `;
            tableBody.appendChild(row);
        }); 

        document.querySelectorAll(".edit-btn").forEach(btn => btn.addEventListener("click", editPrediction));
        document.querySelectorAll(".delete-btn").forEach(btn => btn.addEventListener("click", deletePrediction));

        showPopup("Records loaded successfully!", "green");
    } catch (err) {
        console.error("Error loading predictions:", err);
        tableBody.innerHTML = "<tr><td colspan='5'>Error loading records</td></tr>";
        showPopup("Failed to load records.", "red");
    }
}

// === DELETE PREDICTION ===
async function deletePrediction(e) {
    const id = e.target.dataset.id;
    if (!confirm("Are you sure you want to delete this record?")) return;
    showPopup("Deleting record...", "blue");

    try {
        const res = await fetch(`/delete_prediction/${id}`, { method: "DELETE" });
        if (res.ok) {
            showPopup("Record deleted successfully!", "green");
            loadPredictions();
        } else {
            showPopup("Failed to delete record!", "red");
        }
    } catch (err) {
        console.error(err);
        showPopup("Error while deleting record.", "red");
    }
}

// === EDIT PREDICTION ===
async function editPrediction(e) {
    e.preventDefault();
    const id = e.target.dataset.id;
    showPopup("Loading record for edit...", "blue");

    try {
        const res = await fetch(`/get_prediction/${id}`);
        if (!res.ok) {
            showPopup("Failed to fetch record.", "red");
            return;
        }

        const data = await res.json();

        for (const [key, val] of Object.entries(data)) {
            const input = document.querySelector(`[name="${key}"]`);
            if (input) {
                if (input.tagName === "SELECT" || input.type === "number" || input.type === "text") {
                    input.value = val;
                }
            }
        }

        sections.forEach(sec => sec.classList.remove('active'));
        document.getElementById('check-depression-level').classList.add('active');

        sidebarLinks.forEach(a => a.classList.remove('active'));
        document.querySelector('a[href="#check-depression-level"]').classList.add('active');

        const section = document.getElementById("check-depression-level");
        if (section) {
            section.scrollIntoView({ behavior: "smooth", block: "start" });
            history.replaceState(null, null, "#check-depression-level");

            section.style.transition = "box-shadow 0.3s ease";
            section.style.boxShadow = "0 0 15px rgba(0, 150, 255, 0.7)";
            setTimeout(() => (section.style.boxShadow = "none"), 1500);
        }

        showPopup("Record loaded for editing!", "green");
    } catch (err) {
        console.error("Error loading record:", err);
        showPopup("Something went wrong while loading record.", "red");
    }
}
