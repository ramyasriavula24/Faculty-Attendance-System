# Faculty-Attendance-System
A Faculty Attendance System is a digital application designed to manage and track faculty attendance efficiently. It allows administrators to maintain faculty records, mark daily attendance, and generate attendance reports, reducing paperwork and saving time.
# Faculty Attendance System (FAS)

A web-based system to record and manage college faculty attendance.
Built for the Software Engineering Laboratory project (B.Tech CSE-AIML, VVITU).

## Features
- Login with role-based access: Administrator, HOD, Faculty, Principal
- Faculty management (add, deactivate) with duplicate Faculty ID check
- Mark attendance: Present / Absent / Late / On Leave (duplicate entries prevented)
- Leave requests with HOD approval (approved leave auto-selects "On Leave")
- Attendance correction requests with approval and audit log
- Monthly attendance percentage = (Present + Late) / Total marked days x 100
- Monthly reports, download as CSV (opens in Excel), print / save as PDF

## Demo accounts
| Role | Username | Password |
|------|----------|----------|
| Administrator | admin | admin123 |
| HOD (CSE) | hod | hod123 |
| Faculty | faculty | faculty123 |
| Principal | principal | principal123 |

## How to run
No installation needed.
1. Keep `index.html`, `style.css` and `script.js` in the same folder.
2. Double-click `index.html` (opens in Chrome, Firefox or Edge).
3. Login with a demo account above.

## Project files
- `index.html` - page structure
- `style.css` - styling
- `script.js` - all application logic
- `README.md` - this file

## Notes
- Data is saved in the browser (localStorage), so each browser keeps its own data.
  To reset, clear site data for the page.
- This is a prototype: passwords are stored as plain text for demo purposes.
  The full design in the SRS uses Django/Flask + MySQL + HTTPS.

## Team
SK. Arifa, A. Manasa, A. Ramya Sri, B. Prathyusha, A. Prasanna
Guide: Dr. T. Kameswararao
