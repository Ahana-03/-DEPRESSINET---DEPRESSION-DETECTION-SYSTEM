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

// User icon link to login.html
const goToPageBtn = document.getElementById("goToPage");
if (goToPageBtn) {
    goToPageBtn.addEventListener("click", () => {
        window.location.href = "/action";
    });
}
