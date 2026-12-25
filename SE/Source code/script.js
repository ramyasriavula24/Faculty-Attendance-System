"use strict";
/* Faculty Attendance System - data is stored in browser localStorage (no server needed) */

var STORE_KEY = "fas_data_v1";
var STATUSES = ["Present", "Absent", "Late", "On Leave"];
var db = null;
var currentUser = null;
var currentPage = "dashboard";

/* ---------- helpers ---------- */
function $(id) { return document.getElementById(id); }
function esc(v) {
  return String(v === undefined || v === null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function today() {
  var d = new Date();
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function pad(n) { return n < 10 ? "0" + n : "" + n; }
function uid() { return Date.now() + Math.floor(Math.random() * 1000); }
function cls(status) { return String(status).replace(/\s/g, ""); }
function toast(msg) {
  var t = $("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  setTimeout(function () { t.classList.add("hidden"); }, 2500);
}

/* ---------- storage ---------- */
function seed() {
  return {
    departments: ["CSE", "ECE", "MECH"],
    users: [
      { username: "admin", password: "admin123", role: "Administrator", facultyId: null },
      { username: "hod", password: "hod123", role: "HOD", facultyId: "F001" },
      { username: "faculty", password: "faculty123", role: "Faculty", facultyId: "F002" },
      { username: "principal", password: "principal123", role: "Principal", facultyId: null }
    ],
    faculty: [
      { id: "F001", name: "Dr. T. Kameswararao", email: "kameswar@vvitu.ac.in", phone: "9000000001", dept: "CSE", designation: "Professor", active: true },
      { id: "F002", name: "A. Manasa", email: "manasa@vvitu.ac.in", phone: "9000000002", dept: "CSE", designation: "Assistant Professor", active: true },
      { id: "F003", name: "B. Prathyusha", email: "prathyusha@vvitu.ac.in", phone: "9000000003", dept: "CSE", designation: "Assistant Professor", active: true },
      { id: "F004", name: "A. Ramya Sri", email: "ramya@vvitu.ac.in", phone: "9000000004", dept: "ECE", designation: "Associate Professor", active: true }
    ],
    attendance: [],
    leaves: [],
    corrections: [],
    audit: []
  };
}
function load() {
  try {
    var raw = localStorage.getItem(STORE_KEY);
    db = raw ? JSON.parse(raw) : seed();
  } catch (e) {
    db = seed();
  }
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch (e) { /* storage blocked */ }
}
function logAudit(action, recordId, oldV, newV) {
  db.audit.unshift({ time: new Date().toLocaleString(), user: currentUser.username, action: action, recordId: recordId, oldValue: oldV, newValue: newV });
  save();
}

/* ---------- lookups ---------- */
function facultyById(id) {
  for (var i = 0; i < db.faculty.length; i++) if (db.faculty[i].id === id) return db.faculty[i];
  return null;
}
function myFaculty() { return currentUser.facultyId ? facultyById(currentUser.facultyId) : null; }
function myDept() { var f = myFaculty(); return f ? f.dept : null; }
function visibleFaculty() {
  var list = db.faculty.filter(function (f) { return f.active; });
  if (currentUser.role === "HOD") list = list.filter(function (f) { return f.dept === myDept(); });
  return list;
}
function findAttendance(fid, date) {
  for (var i = 0; i < db.attendance.length; i++) {
    if (db.attendance[i].facultyId === fid && db.attendance[i].date === date) return db.attendance[i];
  }
  return null;
}
function hasApprovedLeave(fid, date) {
  return db.leaves.some(function (l) { return l.facultyId === fid && l.status === "Approved" && l.from <= date && date <= l.to; });
}
function summary(fid, month) {
  var s = { Present: 0, Absent: 0, Late: 0, "On Leave": 0, total: 0, pct: 0 };
  db.attendance.forEach(function (a) {
    if (a.facultyId === fid && a.date.indexOf(month) === 0) { s[a.status]++; s.total++; }
  });
  s.pct = s.total ? ((s.Present + s.Late) / s.total * 100) : 0;
  return s;
}

/* ---------- login / logout ---------- */
function login(e) {
  e.preventDefault();
  var u = $("username").value.trim();
  var p = $("password").value;
  var found = null;
  db.users.forEach(function (x) { if (x.username === u && x.password === p) found = x; });
  if (!found) { $("loginError").textContent = "Invalid username or password."; return; }
  currentUser = found;
  $("loginError").textContent = "";
  $("loginForm").reset();
  $("loginView").classList.add("hidden");
  $("appView").classList.remove("hidden");
  var f = myFaculty();
  $("whoami").textContent = (f ? f.name : found.username) + " (" + found.role + ")";
  currentPage = "dashboard";
  buildNav();
  render();
}
function logout() {
  currentUser = null;
  $("appView").classList.add("hidden");
  $("loginView").classList.remove("hidden");
}

/* ---------- navigation (role based access) ---------- */
function pagesForRole() {
  var r = currentUser.role;
  var p = [["dashboard", "Dashboard"]];
  if (r === "Administrator") p.push(["faculty", "Faculty"], ["mark", "Mark Attendance"], ["corrections", "Corrections"], ["reports", "Reports"], ["audit", "Audit Log"]);
  if (r === "HOD") p.push(["mark", "Mark Attendance"], ["leaves", "Leave Requests"], ["corrections", "Corrections"], ["reports", "Reports"]);
  if (r === "Faculty") p.push(["my", "My Attendance"], ["leaves", "My Leaves"]);
  if (r === "Principal") p.push(["reports", "Reports"]);
  return p;
}
function buildNav() {
  var nav = $("nav");
  nav.innerHTML = "";
  pagesForRole().forEach(function (pg) {
    var b = document.createElement("button");
    b.textContent = pg[1];
    b.className = pg[0] === currentPage ? "active" : "";
    b.onclick = function () { currentPage = pg[0]; buildNav(); render(); };
    nav.appendChild(b);
  });
}
function render() {
  var allowed = pagesForRole().some(function (p) { return p[0] === currentPage; });
  if (!allowed) { $("content").innerHTML = "<div class='card'><h2>Access denied</h2></div>"; return; }
  var map = {
    dashboard: pageDashboard, faculty: pageFaculty, mark: pageMark, my: pageMy,
    leaves: pageLeaves, corrections: pageCorrections, reports: pageReports, audit: pageAudit
  };
  map[currentPage]();
}

/* ---------- pages ---------- */
function pageDashboard() {
  var t = today();
  var list = currentUser.role === "Faculty" ? [] : visibleFaculty();
  var marked = 0, present = 0;
  list.forEach(function (f) {
    var a = findAttendance(f.id, t);
    if (a) { marked++; if (a.status === "Present" || a.status === "Late") present++; }
  });
  var pendingLeaves = db.leaves.filter(function (l) { return l.status === "Pending"; }).length;
  var pendingCorr = db.corrections.filter(function (c) { return c.status === "Pending"; }).length;
  var html = "<h2>Dashboard</h2><p class='muted'>Today: " + esc(t) + "</p><div class='grid'>";
  if (currentUser.role === "Faculty") {
    var s = summary(currentUser.facultyId, t.slice(0, 7));
    html += stat("Days marked (this month)", s.total) + stat("Attendance %", s.pct.toFixed(1) + "%");
  } else {
    html += stat("Active faculty", list.length) + stat("Marked today", marked) + stat("Present today", present) +
            stat("Pending leaves", pendingLeaves) + stat("Pending corrections", pendingCorr);
  }
  $("content").innerHTML = html + "</div>";
}
function stat(label, num) {
  return "<div class='stat'><div class='num'>" + esc(num) + "</div><div class='muted'>" + esc(label) + "</div></div>";
}

/* Faculty management (Administrator) */
function pageFaculty() {
  var opts = db.departments.map(function (d) { return "<option>" + esc(d) + "</option>"; }).join("");
  var rows = db.faculty.map(function (f) {
    return "<tr><td>" + esc(f.id) + "</td><td>" + esc(f.name) + "</td><td>" + esc(f.email) + "</td><td>" + esc(f.dept) +
      "</td><td>" + esc(f.designation) + "</td><td>" + (f.active ? "Active" : "Inactive") + "</td><td>" +
      "<button class='btn small secondary' data-toggle='" + esc(f.id) + "'>" + (f.active ? "Deactivate" : "Activate") + "</button></td></tr>";
  }).join("");
  $("content").innerHTML =
    "<div class='card'><h2>Add Faculty</h2><form id='facForm'><div class='row'>" +
    "<div><label>Faculty ID</label><input id='fId' required></div>" +
    "<div><label>Name</label><input id='fName' required></div>" +
    "<div><label>Email</label><input id='fEmail' type='email' required></div>" +
    "<div><label>Phone</label><input id='fPhone' required></div>" +
    "<div><label>Department</label><select id='fDept'>" + opts + "</select></div>" +
    "<div><label>Designation</label><input id='fDesig' required></div></div>" +
    "<button class='btn' type='submit'>Add Faculty</button></form></div>" +
    "<div class='card'><h2>Faculty List</h2><div class='table-wrap'><table><tr><th>ID</th><th>Name</th><th>Email</th><th>Dept</th><th>Designation</th><th>Status</th><th></th></tr>" +
    rows + "</table></div></div>";

  $("facForm").onsubmit = function (e) {
    e.preventDefault();
    var id = $("fId").value.trim().toUpperCase();
    if (facultyById(id)) { toast("Faculty ID already exists."); return; }
    db.faculty.push({ id: id, name: $("fName").value.trim(), email: $("fEmail").value.trim(), phone: $("fPhone").value.trim(),
      dept: $("fDept").value, designation: $("fDesig").value.trim(), active: true });
    logAudit("Add faculty", id, "", $("fName").value.trim());
    toast("Faculty added."); pageFaculty();
  };
  var btns = document.querySelectorAll("[data-toggle]");
  for (var i = 0; i < btns.length; i++) {
    btns[i].onclick = function () {
      var f = facultyById(this.getAttribute("data-toggle"));
      var old = f.active ? "Active" : "Inactive";
      f.active = !f.active;
      logAudit("Change faculty status", f.id, old, f.active ? "Active" : "Inactive");
      pageFaculty();
    };
  }
}

/* Mark attendance (HOD / Administrator) */
function pageMark() {
  var isAdmin = currentUser.role === "Administrator";
  var deptOpts = db.departments.map(function (d) { return "<option>" + esc(d) + "</option>"; }).join("");
  $("content").innerHTML =
    "<div class='card'><h2>Mark Attendance</h2><div class='row'>" +
    "<div><label>Date</label><input type='date' id='mDate' value='" + today() + "' max='" + today() + "'></div>" +
    (isAdmin ? "<div><label>Department</label><select id='mDept'>" + deptOpts + "</select></div>" : "") +
    "</div><div id='markTable'></div></div>";
  $("mDate").onchange = drawMarkTable;
  if (isAdmin) $("mDept").onchange = drawMarkTable;
  drawMarkTable();
}
function drawMarkTable() {
  var date = $("mDate").value;
  var dept = currentUser.role === "Administrator" ? $("mDept").value : myDept();
  var list = db.faculty.filter(function (f) { return f.active && f.dept === dept; });
  if (!date) { $("markTable").innerHTML = "<p class='error'>Select a date.</p>"; return; }
  if (!list.length) { $("markTable").innerHTML = "<p class='muted'>No active faculty in this department.</p>"; return; }
  var rows = list.map(function (f) {
    var a = findAttendance(f.id, date);
    var cell;
    if (a) {
      cell = "<span class='badge " + cls(a.status) + "'>" + esc(a.status) + "</span> <span class='muted'>(already marked)</span>";
    } else {
      var def = hasApprovedLeave(f.id, date) ? "On Leave" : "Present";
      cell = "<select data-fid='" + esc(f.id) + "'>" + STATUSES.map(function (s) {
        return "<option" + (s === def ? " selected" : "") + ">" + s + "</option>";
      }).join("") + "</select>";
    }
    return "<tr><td>" + esc(f.id) + "</td><td>" + esc(f.name) + "</td><td>" + cell + "</td></tr>";
  }).join("");
  $("markTable").innerHTML = "<div class='table-wrap'><table><tr><th>ID</th><th>Name</th><th>Status</th></tr>" + rows +
    "</table></div><button class='btn' id='saveAtt'>Submit Attendance</button>";
  $("saveAtt").onclick = function () {
    var sels = document.querySelectorAll("#markTable select");
    if (!sels.length) { toast("Nothing to save."); return; }
    for (var i = 0; i < sels.length; i++) {
      var fid = sels[i].getAttribute("data-fid");
      if (findAttendance(fid, date)) continue; /* prevents duplicates */
      db.attendance.push({ id: uid() + i, facultyId: fid, date: date, status: sels[i].value, markedBy: currentUser.username, markedAt: new Date().toLocaleString() });
    }
    save(); toast("Attendance saved."); drawMarkTable();
  };
}

/* Faculty: own attendance + correction requests */
function pageMy() {
  var month = today().slice(0, 7);
  $("content").innerHTML = "<div class='card'><h2>My Attendance</h2><div class='row'><div><label>Month</label>" +
    "<input type='month' id='myMonth' value='" + month + "'></div></div><div id='myTable'></div></div>";
  $("myMonth").onchange = drawMy;
  drawMy();
}
function drawMy() {
  var month = $("myMonth").value || today().slice(0, 7);
  var fid = currentUser.facultyId;
  var s = summary(fid, month);
  var recs = db.attendance.filter(function (a) { return a.facultyId === fid && a.date.indexOf(month) === 0; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  var rows = recs.map(function (a) {
    var pending = db.corrections.some(function (c) { return c.attId === a.id && c.status === "Pending"; });
    return "<tr><td>" + esc(a.date) + "</td><td><span class='badge " + cls(a.status) + "'>" + esc(a.status) + "</span></td><td>" +
      (pending ? "Correction pending" : "<button class='btn small secondary' data-att='" + a.id + "'>Request correction</button>") + "</td></tr>";
  }).join("");
  $("myTable").innerHTML =
    "<p><strong>Present:</strong> " + s.Present + " &nbsp; <strong>Late:</strong> " + s.Late + " &nbsp; <strong>Absent:</strong> " + s.Absent +
    " &nbsp; <strong>On Leave:</strong> " + s["On Leave"] + " &nbsp; <strong>Attendance:</strong> " + s.pct.toFixed(1) + "%</p>" +
    (recs.length ? "<div class='table-wrap'><table><tr><th>Date</th><th>Status</th><th></th></tr>" + rows + "</table></div>" : "<p class='muted'>No records for this month.</p>");
  var btns = document.querySelectorAll("[data-att]");
  for (var i = 0; i < btns.length; i++) {
    btns[i].onclick = function () {
      var id = Number(this.getAttribute("data-att"));
      var rec = null;
      db.attendance.forEach(function (a) { if (a.id === id) rec = a; });
      var newStatus = prompt("Correct status? Type one of: " + STATUSES.join(", "), "Present");
      if (newStatus === null) return;
      if (STATUSES.indexOf(newStatus) < 0) { toast("Invalid status."); return; }
      var reason = prompt("Reason for correction (required):", "");
      if (!reason || !reason.trim()) { toast("Reason is required."); return; }
      db.corrections.push({ id: uid(), attId: rec.id, facultyId: fid, date: rec.date, oldStatus: rec.status, newStatus: newStatus,
        reason: reason.trim(), requestedBy: currentUser.username, status: "Pending" });
      save(); toast("Correction requested."); drawMy();
    };
  }
}

/* Leaves */
function pageLeaves() {
  var isFac = currentUser.role === "Faculty";
  var html = "";
  if (isFac) {
    html += "<div class='card'><h2>Submit Leave Request</h2><form id='leaveForm'><div class='row'>" +
      "<div><label>Type</label><select id='lType'><option>Casual</option><option>Medical</option><option>Earned</option></select></div>" +
      "<div><label>From</label><input type='date' id='lFrom' required></div>" +
      "<div><label>To</label><input type='date' id='lTo' required></div></div>" +
      "<label>Reason</label><textarea id='lReason' required></textarea><button class='btn' type='submit'>Submit</button></form></div>";
  }
  var list = db.leaves.filter(function (l) {
    if (isFac) return l.facultyId === currentUser.facultyId;
    var f = facultyById(l.facultyId);
    return f && f.dept === myDept();
  });
  var rows = list.map(function (l) {
    var f = facultyById(l.facultyId);
    var act = (!isFac && l.status === "Pending")
      ? "<button class='btn small ok' data-ap='" + l.id + "'>Approve</button> <button class='btn small danger' data-rj='" + l.id + "'>Reject</button>" : "";
    return "<tr><td>" + esc(f ? f.name : l.facultyId) + "</td><td>" + esc(l.type) + "</td><td>" + esc(l.from) + " to " + esc(l.to) +
      "</td><td>" + esc(l.reason) + "</td><td><span class='badge " + l.status + "'>" + esc(l.status) + "</span></td><td>" + act + "</td></tr>";
  }).join("");
  html += "<div class='card'><h2>" + (isFac ? "My Leave History" : "Leave Requests") + "</h2>" +
    (list.length ? "<div class='table-wrap'><table><tr><th>Faculty</th><th>Type</th><th>Dates</th><th>Reason</th><th>Status</th><th></th></tr>" + rows + "</table></div>" : "<p class='muted'>No leave requests.</p>") + "</div>";
  $("content").innerHTML = html;

  if (isFac) {
    $("leaveForm").onsubmit = function (e) {
      e.preventDefault();
      if ($("lTo").value < $("lFrom").value) { toast("'To' date must not be before 'From' date."); return; }
      db.leaves.push({ id: uid(), facultyId: currentUser.facultyId, type: $("lType").value, from: $("lFrom").value, to: $("lTo").value,
        reason: $("lReason").value.trim(), status: "Pending" });
      save(); toast("Leave request submitted."); pageLeaves();
    };
  }
  decide("data-ap", "Approved");
  decide("data-rj", "Rejected");
}
function decide(attr, status) {
  var btns = document.querySelectorAll("[" + attr + "]");
  for (var i = 0; i < btns.length; i++) {
    btns[i].onclick = function () {
      var id = Number(this.getAttribute(attr));
      db.leaves.forEach(function (l) { if (l.id === id) { l.status = status; logAudit("Leave " + status, String(id), "Pending", status); } });
      save(); pageLeaves();
    };
  }
}

/* Corrections (HOD / Administrator) */
function pageCorrections() {
  var list = db.corrections.filter(function (c) {
    if (currentUser.role === "Administrator") return true;
    var f = facultyById(c.facultyId);
    return f && f.dept === myDept();
  });
  var rows = list.map(function (c) {
    var f = facultyById(c.facultyId);
    var act = c.status === "Pending"
      ? "<button class='btn small ok' data-ca='" + c.id + "'>Approve</button> <button class='btn small danger' data-cr='" + c.id + "'>Reject</button>" : "";
    return "<tr><td>" + esc(f ? f.name : c.facultyId) + "</td><td>" + esc(c.date) + "</td><td>" + esc(c.oldStatus) + " &rarr; " + esc(c.newStatus) +
      "</td><td>" + esc(c.reason) + "</td><td><span class='badge " + c.status + "'>" + esc(c.status) + "</span></td><td>" + act + "</td></tr>";
  }).join("");
  $("content").innerHTML = "<div class='card'><h2>Attendance Corrections</h2>" +
    (list.length ? "<div class='table-wrap'><table><tr><th>Faculty</th><th>Date</th><th>Change</th><th>Reason</th><th>Status</th><th></th></tr>" + rows + "</table></div>" : "<p class='muted'>No correction requests.</p>") + "</div>";
  var a = document.querySelectorAll("[data-ca]"), r = document.querySelectorAll("[data-cr]"), i;
  for (i = 0; i < a.length; i++) a[i].onclick = function () { resolveCorrection(Number(this.getAttribute("data-ca")), true); };
  for (i = 0; i < r.length; i++) r[i].onclick = function () { resolveCorrection(Number(this.getAttribute("data-cr")), false); };
}
function resolveCorrection(id, approve) {
  db.corrections.forEach(function (c) {
    if (c.id !== id) return;
    c.status = approve ? "Approved" : "Rejected";
    if (approve) {
      db.attendance.forEach(function (a) {
        if (a.id === c.attId) {
          logAudit("Attendance correction: " + c.reason, String(a.id), a.status, c.newStatus);
          a.status = c.newStatus;
        }
      });
    }
  });
  save(); toast(approve ? "Correction approved." : "Correction rejected."); pageCorrections();
}

/* Reports */
function pageReports() {
  var isHod = currentUser.role === "HOD";
  var deptOpts = "<option value=''>All</option>" + db.departments.map(function (d) { return "<option>" + esc(d) + "</option>"; }).join("");
  $("content").innerHTML = "<div class='card'><h2>Monthly Attendance Report</h2><div class='row'>" +
    "<div><label>Month</label><input type='month' id='rMonth' value='" + today().slice(0, 7) + "'></div>" +
    (isHod ? "" : "<div><label>Department</label><select id='rDept'>" + deptOpts + "</select></div>") +
    "</div><div id='repTable'></div></div>";
  $("rMonth").onchange = drawReport;
  if (!isHod) $("rDept").onchange = drawReport;
  drawReport();
}
function reportRows() {
  var month = $("rMonth").value;
  var dept = currentUser.role === "HOD" ? myDept() : $("rDept").value;
  return db.faculty.filter(function (f) { return f.active && (!dept || f.dept === dept); }).map(function (f) {
    var s = summary(f.id, month);
    return [f.id, f.name, f.dept, s.Present, s.Late, s.Absent, s["On Leave"], s.total, s.pct.toFixed(1) + "%"];
  });
}
var REPORT_HEAD = ["ID", "Name", "Dept", "Present", "Late", "Absent", "On Leave", "Total Days", "Attendance %"];
function drawReport() {
  var rows = reportRows();
  var body = rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("");
  $("repTable").innerHTML = "<div class='table-wrap'><table><tr>" + REPORT_HEAD.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr>" + body + "</table></div>" +
    "<button class='btn' id='dlCsv'>Download (Excel/CSV)</button> <button class='btn secondary' id='prt'>Print / Save as PDF</button>";
  $("dlCsv").onclick = function () {
    var lines = [REPORT_HEAD].concat(rows).map(function (r) {
      return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(",");
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "attendance_report_" + $("rMonth").value + ".csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };
  $("prt").onclick = function () { window.print(); };
}

/* Audit log (Administrator) */
function pageAudit() {
  var rows = db.audit.map(function (a) {
    return "<tr><td>" + esc(a.time) + "</td><td>" + esc(a.user) + "</td><td>" + esc(a.action) + "</td><td>" + esc(a.recordId) +
      "</td><td>" + esc(a.oldValue) + "</td><td>" + esc(a.newValue) + "</td></tr>";
  }).join("");
  $("content").innerHTML = "<div class='card'><h2>Audit Log</h2>" +
    (db.audit.length ? "<div class='table-wrap'><table><tr><th>Time</th><th>User</th><th>Action</th><th>Record</th><th>Old</th><th>New</th></tr>" + rows + "</table></div>" : "<p class='muted'>No audit entries yet.</p>") + "</div>";
}

/* ---------- start ---------- */
load();
$("loginForm").addEventListener("submit", login);
$("logoutBtn").addEventListener("click", logout);
