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


// ======================
// Login Card Switching Logic
// ======================
const userLogin = document.getElementById("user-login-button");
const userReg = document.getElementById("user-reg-button");
const adminSelect = document.getElementById("admin-select");
const userFormWrapper = document.getElementById("user-form-wrapper");
const adminFormWrapper = document.getElementById("admin-form-wrapper");
const cards = document.querySelectorAll(".card");

// User Login Click → show user form + image
userLogin.addEventListener("click", () => {
  cards.forEach(card => card.classList.add("hidden"));
  adminFormWrapper.classList.add("hidden");
  userFormWrapper.classList.remove("hidden");
});

// User Registration Navigation
userReg.addEventListener("click", () =>{
  window.location.href = "/register";
});

// Admin Card Click → show admin form + image
adminSelect.addEventListener("click", () => {
  cards.forEach(card => card.classList.add("hidden"));
  userFormWrapper.classList.add("hidden");
  adminFormWrapper.classList.remove("hidden");
});

const adminIcon = document.getElementById('goToPage');
adminIcon.addEventListener('click', () => {
    window.location.href = 'verifyOtp.html';
});




