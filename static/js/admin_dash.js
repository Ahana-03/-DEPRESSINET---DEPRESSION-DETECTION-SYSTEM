// ====== POPUP HELPER (ADDED) ======
function showPopup(message, type = "info") {
    try {
        const t = (type || "info").toString().toLowerCase();
        let cls = "blue";
        if (t === "success" || t === "green") cls = "green";
        else if (t === "error" || t === "red") cls = "red";

        let container = document.getElementById("popup-container");
        if (!container) {
            container = document.createElement("div");
            container.id = "popup-container";
            container.style.position = "fixed";
            container.style.top = "20px";
            container.style.right = "20px";
            container.style.display = "flex";
            container.style.flexDirection = "column";
            container.style.gap = "10px";
            container.style.zIndex = "9999";
            document.body.appendChild(container);
        }

        const popup = document.createElement("div");
        popup.className = `popup ${cls}`;
        popup.setAttribute("role", "status");
        popup.textContent = message;
        container.appendChild(popup);

        popup.offsetHeight; // force reflow
        setTimeout(() => {
            popup.remove();
            if (container && !container.childElementCount) container.remove();
        }, 3800);
    } catch (err) {
        console.error("showPopup error:", err);
    }
}

// ====== THEME TOGGLE ======
const themeToggle = document.getElementById("theme-toggle");
if (themeToggle) {
    themeToggle.addEventListener("click", () => {
        document.body.classList.toggle("dark");
        const isDark = document.body.classList.contains("dark");
        localStorage.setItem("theme", isDark ? "dark" : "light");
        showPopup(`Switched to ${isDark ? "Dark" : "Light"} mode`, "info");
    });
}
if (localStorage.getItem("theme") === "dark") document.body.classList.add("dark");

// ====== SECTION NAVIGATION ======
const sidebarLinks = document.querySelectorAll(".sidebar-menu a");
const sections = document.querySelectorAll(".section");
sidebarLinks.forEach(link => {
    link.addEventListener("click", e => {
        e.preventDefault();
        const targetId = link.getAttribute("href").substring(1);
        sections.forEach(s => s.classList.remove("active"));
        sidebarLinks.forEach(l => l.classList.remove("active"));
        document.getElementById(targetId)?.classList.add("active");
        link.classList.add("active");

        try {
            const label = link.textContent ? link.textContent.trim() : targetId;
            showPopup(`${label} section opened`, "info");
        } catch (err) {}
    });
});
document.getElementById("dashboard")?.classList.add("active");
document.querySelector('a[href="#dashboard"]')?.classList.add("active");

// ====== LOAD PREDICTIONS TABLE ======
async function loadPredictions() {
    const tableBody = document.querySelector("#admin-predictions-table tbody");
    if (!tableBody) return;
    tableBody.innerHTML = "<tr><td colspan='5'>Loading...</td></tr>";

    try {
        const res = await fetch("/admin_get_predictions");
        const json = await res.json();
        if (!json.success) throw new Error(json.message || "Failed");

        const data = json.data;
        if (!data.length) {
            tableBody.innerHTML = "<tr><td colspan='5'>No records found</td></tr>";
            return;
        }

        tableBody.innerHTML = "";
        data.forEach(rec => {
            const formData = Object.entries(rec.form_data || {})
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
                <td><button class="delete-btn" data-id="${rec.id}">Delete</button></td>`;
            tableBody.appendChild(row);
        });

        document.querySelectorAll(".delete-btn").forEach(btn =>
            btn.addEventListener("click", deletePrediction)
        );

        showPopup("Predictions loaded successfully", "success");
    } catch (err) {
        console.error("Error loading predictions:", err);
        tableBody.innerHTML = "<tr><td colspan='5'>Error loading records</td></tr>";
        showPopup("Error loading predictions", "error");
    }
}

async function deletePrediction(e) {
    const id = e.target.dataset.id;
    if (!confirm("Delete this record?")) return;

    try {
        const res = await fetch(`/admin_delete_prediction/${id}`, { method: "DELETE" });
        const data = await res.json();

        if (res.ok && data.success) {
            loadPredictions();
            showPopup(data.message, "success");
        } else {
            showPopup(data.message || "Failed to delete record", "error");
        }
    } catch {
        showPopup("Error deleting record", "error");
    }
}
document.addEventListener("DOMContentLoaded", loadPredictions);

// ====== CONTACT REPORTS ======
async function loadContactReports() {
    const tbody = document.querySelector("#admin-contact-table tbody");
    if (!tbody) return;
    tbody.innerHTML = "<tr><td colspan='6'>Loading...</td></tr>";

    try {
        const res = await fetch("/admin_get_contacts");
        const json = await res.json();
        if (!json.success) throw new Error(json.message);

        const records = json.data;
        if (!records.length) {
            tbody.innerHTML = "<tr><td colspan='6'>No reports found</td></tr>";
            return;
        }

        tbody.innerHTML = "";
        records.forEach(r => {
            const status = r.status || "pending";
            const id = r.id ?? "-";
            const actions = status === "pending"
                ? `<button class="btn-solve" data-id="${id}">Solve</button>
                   <button class="btn-reject" data-id="${id}">Reject</button>`
                : `<span style="color:#666;">No actions</span>`;

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${id}</td>
                <td>${escapeHtml(r.name)}</td>
                <td>${escapeHtml(r.email)}</td>
                <td>${escapeHtml(r.message)}</td>
                <td>${status}</td>
                <td>${actions}</td>`;
            tbody.appendChild(tr);
        });

        tbody.querySelectorAll(".btn-solve").forEach(b =>
            b.addEventListener("click", e => handleChangeStatus(e, "solved"))
        );
        tbody.querySelectorAll(".btn-reject").forEach(b =>
            b.addEventListener("click", e => handleChangeStatus(e, "rejected"))
        );

        showPopup("Contact reports loaded", "success");
    } catch (err) {
        console.error("Error loading contact reports:", err);
        tbody.innerHTML = "<tr><td colspan='6'>Error loading reports</td></tr>";
        showPopup("Error loading contact reports", "error");
    }
}

async function handleChangeStatus(e, status) {
    const id = e.currentTarget.dataset.id;
    if (!confirm(`Mark report #${id} as ${status}?`)) return;

    try {
        const res = await fetch(`/admin_update_contact_status/${id}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status })
        });
        const data = await res.json();

        if (res.ok && data.success) {
            showPopup(data.message, "success");
            loadContactReports();
        } else {
            showPopup(data.message || "Failed to update status", "error");
        }
    } catch {
        showPopup("Error updating contact status", "error");
    }
}

function escapeHtml(str) {
    if (typeof str !== "string") return str;
    return str.replace(/[&<>"']/g, m => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    }[m]));
}

document.addEventListener("DOMContentLoaded", loadContactReports);

// ====== SHOW WELCOME POPUPS ON FIRST LOAD ======
window.addEventListener("load", () => {
    setTimeout(() => {
        showPopup("Welcome, Admin!", "blue");
        showPopup("Dashboard opened", "blue");
    }, 100);
});

// ====== ADMIN DASHBOARD WELCOME HANDLER ======
function showAdminWelcome() {
    try {
        // clear any old popups if needed
        const existing = document.getElementById("popup-container");
        if (existing) existing.remove();

        // show blue popups for admin dashboard
        showPopup("Welcome back, Admin!", "blue");
        showPopup("Dashboard opened", "blue");
    } catch (err) {
        console.error("Error in showAdminWelcome:", err);
    }
}

// Trigger whenever admin_dashboard page loads or reloads
window.addEventListener("pageshow", event => {
    // pageshow fires even on bfcache restore (browser back/forward)
    if (event.persisted || document.readyState === "complete") {
        setTimeout(showAdminWelcome, 100);
    } else {
        window.addEventListener("load", () => setTimeout(showAdminWelcome, 100));
    }
});
