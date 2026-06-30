<<<<<<< HEAD
# HospitalCare — Hospital Appointment Scheduling System

A web-based hospital appointment scheduling system with separate Admin and Patient roles, built with vanilla HTML, CSS, and JavaScript. Originally designed as a console-based Java OOP project, then translated into an interactive web app.

## Features

### Patient
- Register and log in with a username and password
- Browse only the doctors the admin has marked as available
- Book appointments with instant slot-conflict detection
- View personal appointment history with live status badges
- Cancel confirmed/pending appointments

### Admin
- Separate login, protected by an admin password
- Add and remove doctors at any time
- Toggle each doctor's visibility (Available / Unavailable) without deleting them
- View system-wide stats: total doctors, confirmed appointments, cancellations, slot conflicts
- View and cancel **any** patient's appointment
- Filter all appointments by status

### Data Persistence
All data (doctors, patient accounts, appointments) is saved to the browser's `localStorage`, so it survives page refreshes and persists between sessions — no backend or database server required.

## Project Structure

```
hospitalcare-app/
├── index.html      # Page structure and layout (all screens/markup)
├── styles.css       # All styling (design tokens, components, responsive rules)
├── app.js           # All application logic (data layer, rendering, event handlers)
└── README.md
```

## Core Concepts Demonstrated

This project models several object-oriented design patterns in JavaScript, mirroring an earlier Java OOP implementation of the same system:

- **Encapsulation** — `DR` (DoctorRegistry), `AUTH` (AuthService), and `APT` (AppointmentManager) each expose only specific methods to interact with their internal data.
- **Abstraction** — all booking/cancellation logic is hidden behind `APT.book()` and `APT.cancel()`; the UI layer never touches raw data directly.
- **Inheritance-style modeling** — `Doctor` and `Patient` objects share a conceptual base (`id`, `name`) while each carries its own additional fields (`specialization`/`slots` vs `username`/`password`/`history`).
- **Polymorphism-style rendering** — a single `aCard()` function renders an appointment differently depending on whether it's viewed by an admin or a patient.

## How to Run

No build step or server required.

1. Clone or download this repository
2. Open `index.html` directly in any modern browser (Chrome, Firefox, Edge, Safari)

```bash
git clone https://github.com/<your-username>/hospitalcare-app.git
cd hospitalcare-app
open index.html   # or just double-click the file
```

## Default Credentials

| Role  | Login                                  |
|-------|------------------------------------------|
| Admin | Password: `admin123`                     |
| Patient | Register your own account from the landing page |

> **Note:** This is a learning/portfolio project. Passwords are stored in plain text in `localStorage` for simplicity — not suitable for production or handling real patient data.

## Tech Stack

- HTML5
- CSS3 (custom properties, flexbox, grid, animations)
- Vanilla JavaScript (ES6+, async/await)
- Browser `localStorage` API for persistence

## License

This project is open for educational and portfolio use.
=======
# HospitalCare-App
>>>>>>> 573397ef7457ba3e1f522583b1c18b59b6da415c
