// =========================
// 🌗 Theme Toggle
// =========================
const themeToggle = document.getElementById('theme-toggle');
if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark');
        const isDark = document.body.classList.contains('dark');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
    });
}

// Load saved theme
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark') {
    document.body.classList.add('dark');
}

// =========================
// 👤 User Icon Redirect
// =========================
const goToPageBtn = document.getElementById("goToPage");
if (goToPageBtn) {
    goToPageBtn.addEventListener("click", () => {
        window.location.href = "/action";
    });
}

// =========================
// 💬 Popup Notification System
// =========================
function showPopup(message, type = "blue") {
    const container = document.getElementById("popup-container");
    if (!container) return;

    const popup = document.createElement("div");
    popup.className = `popup ${type}`;
    popup.textContent = message;

    container.appendChild(popup);

    setTimeout(() => {
        popup.style.opacity = "0";
        setTimeout(() => popup.remove(), 400);
    }, 4000);
}

// =========================
// ⚡ Load Flask Flash Messages
// =========================
document.addEventListener("DOMContentLoaded", () => {
    const messages = window.flashMessages || [];
    messages.forEach(([category, message]) => {
        const color =
            category === "success" ? "green" :
            category === "error" ? "red" :
            category === "info" ? "blue" : "blue";
        showPopup(message, color);
    });
});

