document.addEventListener('DOMContentLoaded', () => {

    // === DOM Element References (Synchronized with HTML) ===
    const themeToggle = document.getElementById('theme-toggle');
    const setBudgetBtn = document.getElementById('set-budget-btn');
    const navButtons = document.querySelectorAll('.nav-btn');
    const views = document.querySelectorAll('.view');
    const totalSpentEl = document.getElementById('total-spent');
    const budgetLimitText = document.getElementById('budget-limit-text');
    const budgetProgress = document.getElementById('budget-progress');

    // Modals & Forms
    const modalOverlay = document.getElementById('modal-overlay');
    const modalCloseBtn = document.getElementById('modal-close-btn');
    const addExpenseBtn = document.getElementById('add-expense-btn');
    const expenseForm = document.getElementById('expense-form');
    const expenseText = document.getElementById('expense-text');
    const expenseAmount = document.getElementById('expense-amount');
    const expenseCategory = document.getElementById('expense-category');
    const expenseDate = document.getElementById('expense-date');
    const expenseId = document.getElementById('expense-id');
    const modalTitle = document.getElementById('modal-title');
    const modalSubmitBtn = document.getElementById('modal-submit-btn');
    
    // Lists & Filters (CRITICAL: Match these IDs to index.html)
    const dashboardList = document.getElementById('dashboard-list'); 
    const historyList = document.getElementById('history-list'); 
    const recurringList = document.getElementById('recurring-list'); 
    const searchBar = document.getElementById('search-bar'); 
    const categoryFilter = document.getElementById('category-filter'); 
    const exportCsvBtn = document.getElementById('export-csv-btn'); 

    // Recurring Elements
    const addRecurringBtn = document.getElementById('add-recurring-btn');
    const recurringModalOverlay = document.getElementById('recurring-modal-overlay');
    const recurringForm = document.getElementById('recurring-form');
    const recurringModalCloseBtn = document.getElementById('recurring-modal-close-btn');
    const recurringText = document.getElementById('recurring-text');
    const recurringAmount = document.getElementById('recurring-amount');
    const recurringCategory = document.getElementById('recurring-category');
    const recurringDay = document.getElementById('recurring-day');
    const recurringId = document.getElementById('recurring-id');
    const recurringModalTitle = document.getElementById('recurring-modal-title');
    const recurringModalSubmitBtn = document.getElementById('recurring-modal-submit-btn');

    // Chart contexts
    const pieChartCtx = document.getElementById('category-pie-chart').getContext('2d');
    const barChartCtx = document.getElementById('monthly-bar-chart').getContext('2d');
    let categoryPieChart, monthlyBarChart;

    // === App State ===
    let transactions = JSON.parse(localStorage.getItem('transactions')) || [];
    let recurringExpenses = JSON.parse(localStorage.getItem('recurringExpenses')) || []; 
    let budget = localStorage.getItem('budget');
    budget = (budget === null || budget === 'null') ? null : Number(budget);

    // === UTILITY FUNCTIONS ===

    function saveToLocalStorage() {
        localStorage.setItem('transactions', JSON.stringify(transactions));
        localStorage.setItem('recurringExpenses', JSON.stringify(recurringExpenses)); 
        localStorage.setItem('budget', budget !== null ? budget.toString() : null); 
    }

    // Theme Toggle (Simplified)
    function toggleTheme() {
        document.body.classList.toggle('dark-mode');
        // Update chart colors instantly
        updatePieChart();
        updateBarChart();
        const icon = themeToggle.querySelector('i');
        if (document.body.classList.contains('dark-mode')) {
            icon.classList.replace('fa-moon', 'fa-sun');
            localStorage.setItem('theme', 'dark');
        } else {
            icon.classList.replace('fa-sun', 'fa-moon');
            localStorage.setItem('theme', 'light');
        }
    }

    function loadTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.body.classList.remove('light-mode', 'dark-mode');
        document.body.classList.add(savedTheme);
        const icon = themeToggle.querySelector('i');
        if (savedTheme === 'dark') {
            icon.classList.replace('fa-moon', 'fa-sun');
        } else {
            icon.classList.replace('fa-sun', 'fa-moon');
        }
    }
    
    // View Switcher (Synchronized)
    function switchView(viewId) {
        views.forEach(view => view.classList.add('hidden'));
        document.getElementById(viewId).classList.remove('hidden');
        
        navButtons.forEach(btn => btn.classList.remove('active'));
        document.querySelector(`[data-view="${viewId}"]`).classList.add('active');
    }

    // Data Formatting
    function generateID() { return Math.floor(Math.random() * 1000000000).toString(); }
    function formatCurrency(amount) { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount); }
    function formatDate(dateString) {
        const date = new Date(dateString + 'T00:00:00');
        return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    }
    function getCategoryIcon(category) {
        switch (category) {
            case 'Food': return 'fa-solid fa-utensils';
            case 'Transport': return 'fa-solid fa-bus';
            case 'Supplies': return 'fa-solid fa-bag-shopping';
            case 'Fees': return 'fa-solid fa-graduation-cap';
            case 'Entertainment': return 'fa-solid fa-film';
            default: return 'fa-solid fa-tags';
        }
    }
    function getCategoryColor(category) {
        switch (category) {
            case 'Food': return '#f1b44c'; // Orange
            case 'Transport': return '#50a5f1'; // Light Blue
            case 'Supplies': return '#34c38f'; // Green
            case 'Fees': return '#9b59b6'; // Purple
            case 'Entertainment': return '#e74c3c'; // Red
            case 'Other': return '#7f8c8d'; // Gray
            default: return '#7f8c8d'; 
        }
    }

    // --- RECURRING LOGIC (Runs on Init) ---
    function checkRecurringExpenses() {
        const today = new Date();
        const dayOfMonth = today.getDate();
        const currentMonthYear = today.getFullYear() * 12 + today.getMonth();

        recurringExpenses.forEach(item => {
            if (Number(item.dayOfMonth) === dayOfMonth) {
                // Check if it was already added this month
                const lastAddedDate = item.lastAdded ? new Date(item.lastAdded) : null;
                const lastAddedMonthYear = lastAddedDate ? lastAddedDate.getFullYear() * 12 + lastAddedDate.getMonth() : -1;

                if (lastAddedMonthYear < currentMonthYear) {
                    const transactionData = {
                        id: generateID(),
                        text: item.text,
                        amount: +item.amount,
                        category: item.category,
                        date: today.toISOString().split('T')[0], // YYYY-MM-DD format
                    };
                    transactions.push(transactionData);
                    item.lastAdded = today.toISOString().split('T')[0];
                }
            }
        });

        saveToLocalStorage();
    }


    // === RENDERING FUNCTIONS (Fixes Stale Data) ===

    function createTransactionListItem(transaction, isRecurring = false) {
        const item = document.createElement('li');
        item.dataset.id = transaction.id;
        item.style.borderLeft = `5px solid ${getCategoryColor(transaction.category)}`;
        
        const dayDisplay = isRecurring ? `Day ${transaction.dayOfMonth}` : `${formatDate(transaction.date)} • ${transaction.category}`;

        item.innerHTML = `
            <div class="expense-info ${!isRecurring ? 'edit-trigger' : ''}"> 
                <div class="expense-icon" style="background-color: ${getCategoryColor(transaction.category)};">
                    <i class="${getCategoryIcon(transaction.category)}"></i>
                </div>
                <div class="expense-details">
                    <span class="title">${transaction.text}</span>
                    <span class="date-category">${dayDisplay}</span>
                </div>
            </div>
            <div class="expense-amount">
                <span>${formatCurrency(transaction.amount)}</span>
                <button class="delete-btn" aria-label="Delete expense">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </div>
        `;
        return item;
    }

    // Dashboard: Shows only the 5 most recent transactions
    function renderDashboardList() {
        dashboardList.innerHTML = '';
        
        const recentTransactions = transactions
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .slice(0, 5);

        if (recentTransactions.length === 0) {
            dashboardList.innerHTML = '<li><p style="text-align: center; color: var(--text-light);">No recent expenses recorded.</p></li>';
        }

        recentTransactions.forEach(t => dashboardList.appendChild(createTransactionListItem(t)));
    }

    // History: Shows filtered/all transactions
    function renderHistoryList() {
        historyList.innerHTML = '';
        
        const searchTerm = searchBar.value.toLowerCase();
        const filterCategory = categoryFilter.value;

        let filteredTransactions = transactions
            .filter(t => t.text.toLowerCase().includes(searchTerm))
            .filter(t => filterCategory === 'all' || t.category === filterCategory);
        
        if (filteredTransactions.length === 0) {
            historyList.innerHTML = '<li><p style="text-align: center; color: var(--text-light);">No transactions found based on your filters.</p></li>';
        }

        filteredTransactions
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .forEach(t => historyList.appendChild(createTransactionListItem(t)));
    }
    
    // Recurring: Shows the recurring items list
    function renderRecurringList() {
        recurringList.innerHTML = '';
        if (recurringExpenses.length === 0) {
            recurringList.innerHTML = '<li><p style="text-align: center; color: var(--text-light);">No recurring expenses set up.</p></li>';
        }
        recurringExpenses.forEach(item => {
            recurringList.appendChild(createTransactionListItem(item, true)); 
        });
    }

    function updateBudget() {
        const totalSpent = transactions.reduce((acc, t) => acc + t.amount, 0);
        totalSpentEl.textContent = formatCurrency(totalSpent);

        if (budget === null || budget === 0) {
            budgetLimitText.textContent = `Limit: Not Set`;
            budgetProgress.style.width = `0%`;
            budgetProgress.style.backgroundColor = 'var(--primary-color)';
            totalSpentEl.style.color = 'var(--primary-color)'; 
            setBudgetBtn.textContent = 'Set Limit';
        } else {
            const percentage = Math.min((totalSpent / budget) * 100, 100);
            
            budgetLimitText.textContent = `Limit: ${formatCurrency(budget)}`;
            budgetProgress.style.width = `${percentage}%`;
            budgetProgress.style.backgroundColor = percentage >= 100 ? 'var(--danger-color)' : (percentage > 80 ? '#f39c12' : 'var(--primary-color)');
            totalSpentEl.style.color = percentage >= 100 ? 'var(--danger-color)' : 'var(--primary-color)'; 
            setBudgetBtn.textContent = 'Change Limit';
        }
    }

    // **CORE FUNCTION:** Updates all parts of the UI
    function updateUI() {
        // 1. Update List based on active view
        const activeViewBtn = document.querySelector('.nav-btn.active');
        const activeViewId = activeViewBtn ? activeViewBtn.dataset.view : 'dashboard-view';

        if (activeViewId === 'dashboard-view') {
            renderDashboardList();
        } else if (activeViewId === 'history-view') {
            renderHistoryList();
        } else if (activeViewId === 'recurring-view') {
            renderRecurringList();
        }
        
        // 2. Update Budget and Charts (always run)
        updateBudget();
        updatePieChart();
        updateBarChart();
    }


    // === EVENT HANDLERS ===

    function toggleModal(show = true, isRecurring = false) {
        const overlay = isRecurring ? recurringModalOverlay : modalOverlay;
        const form = isRecurring ? recurringForm : expenseForm;

        if (show) {
            overlay.classList.remove('hidden');
        } else {
            overlay.classList.add('hidden');
            form.reset();
            // Reset fields on close
            if (!isRecurring) {
                expenseId.value = '';
                expenseDate.valueAsDate = new Date();
                modalTitle.textContent = 'Add New Expense';
                modalSubmitBtn.textContent = 'Add Expense';
            } else {
                 recurringId.value = '';
                 recurringModalTitle.textContent = 'Add Recurring Expense';
                 recurringModalSubmitBtn.textContent = 'Add Expense';
            }
        }
    }

    function handleFormSubmit(e) {
        e.preventDefault();
        
        const id = expenseId.value;
        const transactionData = {
            id: id || generateID(),
            text: expenseText.value,
            amount: +expenseAmount.value,
            category: expenseCategory.value,
            date: expenseDate.value,
        };

        if (id) {
            transactions = transactions.map(t => t.id === id ? transactionData : t);
        } else {
            transactions.push(transactionData);
        }

        saveToLocalStorage();
        updateUI(); 
        toggleModal(false);
    }
    
    function handleRecurringFormSubmit(e) {
        e.preventDefault();
        const id = recurringId.value;
        const item = {
            id: id || generateID(),
            text: recurringText.value,
            amount: +recurringAmount.value,
            category: recurringCategory.value,
            dayOfMonth: recurringDay.value,
            lastAdded: null 
        };

        if (id) {
            recurringExpenses = recurringExpenses.map(r => r.id === id ? item : r);
        } else {
            recurringExpenses.push(item);
        }
        
        saveToLocalStorage();
        updateUI();
        toggleModal(false, true);
    }

    function handleListClick(e) {
        const li = e.target.closest('li');
        if (!li) return;
        
        const id = li.dataset.id;
        const deleteBtn = e.target.closest('.delete-btn');
        const editTrigger = e.target.closest('.edit-trigger'); 

        if (deleteBtn) {
            li.classList.add('deleting');
            li.addEventListener('animationend', () => {
                // Determine if it's a regular transaction or recurring
                if (e.currentTarget.id === 'recurring-list') {
                    recurringExpenses = recurringExpenses.filter(r => r.id !== id);
                } else {
                    transactions = transactions.filter(t => t.id !== id);
                }
                saveToLocalStorage();
                updateUI(); 
            });
        } else if (editTrigger) {
            editTransaction(id);
        }
    }

    function editTransaction(id) {
        const transaction = transactions.find(t => t.id === id);
        if (!transaction) return;

        expenseId.value = transaction.id;
        expenseText.value = transaction.text;
        expenseAmount.value = transaction.amount;
        expenseCategory.value = transaction.category;
        expenseDate.value = transaction.date;
        
        modalTitle.textContent = 'Edit Expense';
        modalSubmitBtn.textContent = 'Update Expense';
        
        toggleModal(true);
    }

    function setBudget() {
        const currentBudgetDisplay = budget === null ? '0' : budget;
        const newBudget = prompt('Enter your new monthly budget:', currentBudgetDisplay);
        
        if (newBudget !== null) {
            const numericBudget = +newBudget;
            if (!isNaN(numericBudget) && numericBudget >= 0) {
                budget = numericBudget === 0 ? null : numericBudget; 
                saveToLocalStorage();
                updateBudget();
            } else {
                alert('Please enter a valid non-negative number.');
            }
        }
    }

    // Chart Update Functions
    function updatePieChart() {
        // Chart logic...
        const categoryData = transactions.reduce((acc, t) => {
            acc[t.category] = (acc[t.category] || 0) + t.amount;
            return acc;
        }, {});

        const labels = Object.keys(categoryData);
        const data = Object.values(categoryData);
        const textColor = getComputedStyle(document.body).getPropertyValue('--text-color');
        
        const chartData = {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: ['#4a6cf7', '#34c38f', '#f1b44c', '#e74c3c', '#50a5f1', '#9b59b6', '#7f8c8d'],
                borderColor: getComputedStyle(document.body).getPropertyValue('--card-bg'),
                borderWidth: 2, hoverOffset: 4
            }]
        };

        const chartOptions = {
            responsive: true, maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: textColor, font: { size: 12 }}},
                tooltip: { callbacks: { label: (c) => ` ${c.label}: ${formatCurrency(c.raw)}` } }
            }
        };

        if (categoryPieChart) {
            categoryPieChart.data = chartData;
            categoryPieChart.options.plugins.legend.labels.color = textColor;
            categoryPieChart.update();
        } else {
            categoryPieChart = new Chart(pieChartCtx, { type: 'pie', data: chartData, options: chartOptions });
        }
    }
    
    function updateBarChart() {
        // Chart logic...
        const monthlyData = new Array(12).fill(0);
        const currentYear = new Date().getFullYear();
        transactions.forEach(t => {
            const date = new Date(t.date + 'T00:00:00');
            if (date.getFullYear() === currentYear) {
                monthlyData[date.getMonth()] += t.amount;
            }
        });
        
        const textColor = getComputedStyle(document.body).getPropertyValue('--text-color');
        const gridColor = getComputedStyle(document.body).getPropertyValue('--border-color');
        const chartData = {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
            datasets: [{
                label: `Expenses (${currentYear})`,
                data: monthlyData,
                backgroundColor: 'rgba(74, 108, 247, 0.7)',
                borderColor: '#4a6cf7',
                borderWidth: 1, borderRadius: 5,
                hoverBackgroundColor: 'rgba(74, 108, 247, 1)'
            }]
        };

        const chartOptions = {
            responsive: true, maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { color: textColor, callback: (v) => `₹${v/1000}k` },
                    grid: { color: gridColor }
                },
                x: { ticks: { color: textColor }, grid: { display: false } }
            },
            plugins: {
                legend: { position: 'top', labels: { color: textColor }},
                tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${formatCurrency(c.raw)}` }}
            }
        };

        if (monthlyBarChart) {
            monthlyBarChart.data = chartData;
            monthlyBarChart.options.scales.x.ticks.color = textColor;
            monthlyBarChart.options.scales.y.ticks.color = textColor;
            monthlyBarChart.options.scales.y.grid.color = gridColor;
            monthlyBarChart.options.plugins.legend.labels.color = textColor;
            monthlyBarChart.update();
        } else {
            monthlyBarChart = new Chart(barChartCtx, { type: 'bar', data: chartData, options: chartOptions });
        }
    }
    
    // CSV Export
    function exportToCSV() {
        let csvContent = "data:text/csv;charset=utf-8,";
        csvContent += "ID,Description,Amount,Category,Date\n";

        transactions.forEach(t => {
            const row = [
                `"${t.id}"`, 
                `"${t.text.replace(/"/g, '""')}"`, 
                t.amount, 
                t.category, 
                t.date
            ].join(',');
            csvContent += row + "\n";
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "hostel_expenses.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }


    // === INITIALIZATION ===

    function init() {
        loadTheme();
        checkRecurringExpenses(); 
        expenseDate.valueAsDate = new Date();
        
        // Event listeners
        themeToggle.addEventListener('click', toggleTheme);
        setBudgetBtn.addEventListener('click', setBudget);
        exportCsvBtn.addEventListener('click', exportToCSV); 

        // Expense Modal
        addExpenseBtn.addEventListener('click', () => toggleModal(true));
        modalCloseBtn.addEventListener('click', () => toggleModal(false));
        modalOverlay.addEventListener('click', (e) => e.target === modalOverlay && toggleModal(false));
        expenseForm.addEventListener('submit', handleFormSubmit);

        // Recurring Modal
        addRecurringBtn.addEventListener('click', () => toggleModal(true, true)); // true for isRecurring
        recurringModalCloseBtn.addEventListener('click', () => toggleModal(false, true));
        recurringModalOverlay.addEventListener('click', (e) => e.target === recurringModalOverlay && toggleModal(false, true));
        recurringForm.addEventListener('submit', handleRecurringFormSubmit);

        // List Clicks (One function handles all three lists)
        dashboardList.addEventListener('click', handleListClick); 
        historyList.addEventListener('click', handleListClick); 
        recurringList.addEventListener('click', handleListClick); // Note: Simplified recurring click handling to use the same function

        // Filters
        searchBar.addEventListener('input', renderHistoryList);
        categoryFilter.addEventListener('change', renderHistoryList);

        // Navigation
        navButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                switchView(e.currentTarget.dataset.view);
                updateUI(); 
            });
        });

        // Initial UI render
        updateUI();
        switchView('dashboard-view');
    }

    // Run the app!
    init();
});