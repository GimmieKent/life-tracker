const KEYS = {
  routines: "lt_routines_v1",
  budget: "lt_budget_v1"
};

// --- DOM Elements ---
const todayDateEl = document.getElementById("today-date");
const tabButtons = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");

// Routines DOM
const routineForm = document.getElementById("routine-form");
const routineTitleInput = document.getElementById("routine-title");
const routineTimeInput = document.getElementById("routine-time");
const routineListEl = document.getElementById("routine-list");

// Budget DOM
const unassignedEl = document.getElementById("unassigned-balance");
const envelopeTotalEl = document.getElementById("envelope-total");
const cashForm = document.getElementById("cash-form");
const cashAmountInput = document.getElementById("cash-amount");
const envelopeForm = document.getElementById("envelope-form");
const envelopeNameInput = document.getElementById("envelope-name");
const envelopeListEl = document.getElementById("envelope-list");
const expenseForm = document.getElementById("expense-form");
const expenseNoteInput = document.getElementById("expense-note");
const expenseAmountInput = document.getElementById("expense-amount");
const expenseSourceSelect = document.getElementById("expense-source");
const expenseListEl = document.getElementById("expense-list");

// --- State ---
let routines = loadJSON(KEYS.routines, []);
let budget = loadJSON(KEYS.budget, {
  unassignedCash: 0,
  envelopes: [], // { id, name, balance }
  expenses: []   // { id, note, amount, sourceLabel, createdAt }
});

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error("Storage read error:", e);
    return fallback;
  }
}

function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function formatMoney(num) {
  return Number(num || 0).toFixed(2);
}

// --- Tabs ---
tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    tabButtons.forEach((b) => b.classList.toggle("active", b === btn));
    tabPanels.forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tab-${target}`);
    });
  });
});

// --- Routines Logic ---
function addRoutine(title, time) {
  routines.push({
    id: Date.now(),
    title: title.trim(),
    time: time || "",
    completed: false
  });
  saveJSON(KEYS.routines, routines);
  renderRoutines();
}

function toggleRoutine(id) {
  routines = routines.map((r) =>
    r.id === id ? { ...r, completed: !r.completed } : r
  );
  saveJSON(KEYS.routines, routines);
  renderRoutines();
}

function deleteRoutine(id) {
  routines = routines.filter((r) => r.id !== id);
  saveJSON(KEYS.routines, routines);
  renderRoutines();
}

function renderRoutines() {
  routineListEl.innerHTML = "";

  if (routines.length === 0) {
    routineListEl.innerHTML = `<li class="empty-msg">No routines or schedules yet.</li>`;
    return;
  }

  routines.forEach((item) => {
    const li = document.createElement("li");
    li.className = `list-row ${item.completed ? "done" : ""}`;

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "routine-main";
    toggleBtn.addEventListener("click", () => toggleRoutine(item.id));

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = item.completed;
    checkbox.readOnly = true;

    const textBox = document.createElement("div");
    const titleSpan = document.createElement("span");
    titleSpan.className = `routine-title ${item.completed ? "done" : ""}`;
    titleSpan.textContent = item.title;
    textBox.appendChild(titleSpan);

    if (item.time) {
      const timeDiv = document.createElement("div");
      timeDiv.className = "routine-time";
      timeDiv.textContent = item.time;
      textBox.appendChild(timeDiv);
    }

    toggleBtn.appendChild(checkbox);
    toggleBtn.appendChild(textBox);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-icon-del";
    delBtn.textContent = "✕";
    delBtn.addEventListener("click", () => deleteRoutine(item.id));

    li.appendChild(toggleBtn);
    li.appendChild(delBtn);
    routineListEl.appendChild(li);
  });
}

routineForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!routineTitleInput.value.trim()) return;
  addRoutine(routineTitleInput.value, routineTimeInput.value);
  routineTitleInput.value = "";
  routineTimeInput.value = "";
  routineTitleInput.focus();
});

// --- Budget & Envelopes Logic ---
function addCash(amount) {
  budget.unassignedCash += amount;
  saveJSON(KEYS.budget, budget);
  renderBudget();
}

function createEnvelope(name) {
  budget.envelopes.push({
    id: Date.now(),
    name: name.trim(),
    balance: 0
  });
  saveJSON(KEYS.budget, budget);
  renderBudget();
}

function moveCashToEnvelope(envelopeId, amount) {
  if (amount <= 0) return;
  if (amount > budget.unassignedCash) {
    alert("Not enough unassigned cash for that amount.");
    return;
  }
  const env = budget.envelopes.find((e) => e.id === envelopeId);
  if (!env) return;

  budget.unassignedCash -= amount;
  env.balance += amount;
  saveJSON(KEYS.budget, budget);
  renderBudget();
}

function recordExpense(note, amount, sourceValue) {
  if (amount <= 0) return;

  let sourceLabel = "Unassigned Cash";

  if (sourceValue === "__cash__") {
    if (amount > budget.unassignedCash) {
      alert("Not enough unassigned cash.");
      return;
    }
    budget.unassignedCash -= amount;
  } else {
    const envId = Number(sourceValue);
    const env = budget.envelopes.find((e) => e.id === envId);
    if (!env) return;
    if (amount > env.balance) {
      alert(`Not enough money in "${env.name}" envelope.`);
      return;
    }
    env.balance -= amount;
    sourceLabel = `Envelope: ${env.name}`;
  }

  budget.expenses.unshift({
    id: Date.now(),
    note: note.trim(),
    amount,
    sourceLabel
  });

  saveJSON(KEYS.budget, budget);
  renderBudget();
}

function renderBudget() {
  const envSum = budget.envelopes.reduce((sum, e) => sum + e.balance, 0);
  unassignedEl.textContent = formatMoney(budget.unassignedCash);
  envelopeTotalEl.textContent = formatMoney(envSum);

  // Render Envelopes
  envelopeListEl.innerHTML = "";
  if (budget.envelopes.length === 0) {
    envelopeListEl.innerHTML = `<div class="card empty-msg">No envelopes yet. Create one above.</div>`;
  } else {
    budget.envelopes.forEach((env) => {
      const card = document.createElement("div");
      card.className = "envelope-card";

      const top = document.createElement("div");
      top.className = "envelope-top";
      top.innerHTML = `<strong>${env.name}</strong><span class="envelope-amount">${formatMoney(env.balance)}</span>`;

      const actions = document.createElement("div");
      actions.className = "envelope-actions";

      const allocInput = document.createElement("input");
      allocInput.type = "number";
      allocInput.step = "0.01";
      allocInput.min = "0.01";
      allocInput.placeholder = "Allocate from cash";

      const allocBtn = document.createElement("button");
      allocBtn.type = "button";
      allocBtn.className = "btn-secondary";
      allocBtn.textContent = "Put In";
      allocBtn.addEventListener("click", () => {
        const val = parseFloat(allocInput.value);
        if (!val || val <= 0) return;
        moveCashToEnvelope(env.id, val);
        allocInput.value = "";
      });

      actions.appendChild(allocInput);
      actions.appendChild(allocBtn);

      card.appendChild(top);
      card.appendChild(actions);
      envelopeListEl.appendChild(card);
    });
  }

  // Update Expense Source Dropdown
  const currentSelection = expenseSourceSelect.value;
  expenseSourceSelect.innerHTML = `<option value="__cash__">Unassigned Cash</option>`;
  budget.envelopes.forEach((env) => {
    const opt = document.createElement("option");
    opt.value = String(env.id);
    opt.textContent = `Envelope: ${env.name}`;
    expenseSourceSelect.appendChild(opt);
  });
  if ([...expenseSourceSelect.options].some((o) => o.value === currentSelection)) {
    expenseSourceSelect.value = currentSelection;
  }

  // Render Expenses
  expenseListEl.innerHTML = "";
  if (budget.expenses.length === 0) {
    expenseListEl.innerHTML = `<li class="empty-msg">No expenses recorded yet.</li>`;
  } else {
    budget.expenses.slice(0, 15).forEach((exp) => {
      const li = document.createElement("li");
      li.className = "list-row";
      li.innerHTML = `
        <div>
          <div><strong>${exp.note}</strong></div>
          <div class="routine-time">${exp.sourceLabel}</div>
        </div>
        <strong>-${formatMoney(exp.amount)}</strong>
      `;
      expenseListEl.appendChild(li);
    });
  }
}

cashForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const val = parseFloat(cashAmountInput.value);
  if (!val || val <= 0) return;
  addCash(val);
  cashAmountInput.value = "";
});

envelopeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!envelopeNameInput.value.trim()) return;
  createEnvelope(envelopeNameInput.value);
  envelopeNameInput.value = "";
});

expenseForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const val = parseFloat(expenseAmountInput.value);
  if (!expenseNoteInput.value.trim() || !val || val <= 0) return;
  recordExpense(expenseNoteInput.value, val, expenseSourceSelect.value);
  expenseNoteInput.value = "";
  expenseAmountInput.value = "";
});

// --- Init ---
todayDateEl.textContent = new Date().toLocaleDateString(undefined, {
  weekday: "long",
  month: "short",
  day: "numeric",
  year: "numeric"
});

renderRoutines();
renderBudget();