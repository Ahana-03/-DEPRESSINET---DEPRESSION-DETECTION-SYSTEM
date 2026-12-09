// Theme toggle functionality
const themeToggle = document.getElementById('theme-toggle');
themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    const isDark = document.body.classList.contains('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
});

// Load saved theme
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark') {
    document.body.classList.add('dark');
}


// Password validation elements
const password = document.getElementById("password");
const confirmPassword = document.getElementById("confirm-password");
const form = document.getElementById("user-form");
const matchError = document.getElementById("match-error");

// Rules
const rules = {
    length: document.getElementById("rule-length"),
    upper: document.getElementById("rule-upper"),
    lower: document.getElementById("rule-lower"),
    number: document.getElementById("rule-number"),
    special: document.getElementById("rule-special")
};

// Helper function
function updateRule(element, condition) {
    if (condition) {
        element.style.color = "green";
        element.textContent = element.textContent.replace("❌", "✅");
    } else {
        element.style.color = "red";
        element.textContent = element.textContent.replace("✅", "❌");
    }
}

// Live password checking
password.addEventListener("input", () => {
    const value = password.value;

    updateRule(rules.length, value.length >= 8);
    updateRule(rules.upper, /[A-Z]/.test(value));
    updateRule(rules.lower, /[a-z]/.test(value));
    updateRule(rules.number, /\d/.test(value));
    updateRule(rules.special, /[@$!%*?&]/.test(value));
});

// Confirm password check
confirmPassword.addEventListener("input", () => {
    if (password.value !== confirmPassword.value) {
        matchError.style.display = "block";
    } else {
        matchError.style.display = "none";
    }
});

// Form submission validation
form.addEventListener("submit", (e) => {
    const validPassword =
        password.value.length >= 8 &&
        /[A-Z]/.test(password.value) &&
        /[a-z]/.test(password.value) &&
        /\d/.test(password.value) &&
        /[@$!%*?&]/.test(password.value);

    if (!validPassword || password.value !== confirmPassword.value) {
        e.preventDefault();
        matchError.style.display = "block";
    }
});
