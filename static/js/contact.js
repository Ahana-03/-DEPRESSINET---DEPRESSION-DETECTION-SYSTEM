// ---------- Theme toggle ----------
const themeToggle = document.getElementById('theme-toggle');
if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark');
        const isDark = document.body.classList.contains('dark');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
    });

    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark');
    }
}

// ---------- Go To Page ----------
const goToPageBtn = document.getElementById("goToPage");
if (goToPageBtn) {
    goToPageBtn.addEventListener("click", () => {
        window.location.href = "/action";
    });
}

// ---------- Popup Notification ----------
function showPopup(message, type = 'blue') {
    const container = document.getElementById('popup-container');
    if (!container) return;

    // Remove any existing popups before showing new one
    container.innerHTML = '';

    const popup = document.createElement('div');
    popup.className = `popup ${type}`;
    popup.textContent = message;

    container.appendChild(popup);

    // Keep visible for 5 seconds before removal
    setTimeout(() => {
        popup.style.opacity = '0';
        setTimeout(() => popup.remove(), 500); // remove smoothly after fade
    }, 5000);
}

// ---------- Contact Form Validation ----------
const contactForm = document.getElementById('contactForm');
if (contactForm) {
    const nameInput = document.getElementById('name');
    const emailInput = document.getElementById('email');
    const messageInput = document.getElementById('message');
    const nameError = document.getElementById('nameError');
    const emailError = document.getElementById('emailError');
    const messageError = document.getElementById('messageError');

    function validateName(name) {
        if (name.trim() === '') return 'Name is required';
        if (name.trim().length < 2) return 'Name must be at least 2 characters long';
        return '';
    }

    function validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (email.trim() === '') return 'Email is required';
        if (!emailRegex.test(email)) return 'Please enter a valid email address';
        return '';
    }

    function validateMessage(message) {
        if (message.trim() === '') return 'Message is required';
        if (message.trim().length < 10) return 'Message must be at least 10 characters long';
        return '';
    }

    function showError(element, message) {
        element.textContent = message;
        element.style.display = 'block';
    }

    function hideError(element) {
        element.textContent = '';
        element.style.display = 'none';
    }

    function validateForm() {
        let isValid = true;

        const nameValidation = validateName(nameInput.value);
        if (nameValidation) {
            showError(nameError, nameValidation);
            isValid = false;
        } else hideError(nameError);

        const emailValidation = validateEmail(emailInput.value);
        if (emailValidation) {
            showError(emailError, emailValidation);
            isValid = false;
        } else hideError(emailError);

        const messageValidation = validateMessage(messageInput.value);
        if (messageValidation) {
            showError(messageError, messageValidation);
            isValid = false;
        } else hideError(messageError);

        return isValid;
    }

    // ---------- Submit Handler ----------
    contactForm.addEventListener('submit', (e) => {
        if (!validateForm()) {
            e.preventDefault(); // Stop submission if invalid
            showPopup('Please fix the highlighted errors before submitting.', 'blue');
            return;
        }

    });

    // ---------- Real-time validation ----------
    nameInput.addEventListener('blur', () => {
        const validation = validateName(nameInput.value);
        validation ? showError(nameError, validation) : hideError(nameError);
    });

    emailInput.addEventListener('blur', () => {
        const validation = validateEmail(emailInput.value);
        validation ? showError(emailError, validation) : hideError(emailError);
    });

    messageInput.addEventListener('blur', () => {
        const validation = validateMessage(messageInput.value);
        validation ? showError(messageError, validation) : hideError(messageError);
    });
}
