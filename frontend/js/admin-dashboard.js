document.addEventListener('DOMContentLoaded', async () => {
    // Check authentication and admin role
    const user = await checkAuthOrRedirect();
    if (!user || user.role !== 'admin') {
        window.location.href = 'login.html';
        return;
    }

    // Populate admin info
    const adminNameElement = document.getElementById('adminName');
    if (adminNameElement) {
        adminNameElement.textContent = `${user.first_name || user.username} ${user.last_name || ''}`;
    }

    // Logout functionality
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }

    // Load dashboard data
    await loadDashboardData();

    // Set up event listeners
    setupEventListeners();
});

async function loadDashboardData() {
    try {
        // Fetch all data with proper error handling for each endpoint
        const [usersResult, propertiesResult, transfersResult] = await Promise.all([
            API.getAllUsers(),
            API.getProperties(),
            API.getAllTransfers()
        ]);

        // Fetch complaints separately with its own error handling
        let complaintsResult = { complaints: [] };
        try {
            const response = await fetch('/api/complaints');
            if (response.ok) {
                complaintsResult = await response.json();
            }
        } catch (e) {
            console.warn('Failed to load complaints:', e);
        }

        // Update stats
        const users = usersResult.success ? usersResult.users : [];
        const properties = propertiesResult.success ? propertiesResult.properties : [];
        const transfers = transfersResult.success ? transfersResult.transfers : [];
        const complaints = complaintsResult.complaints || [];

        // Update dashboard stats
        updateStats(users, properties, transfers);

        // Render users table
        renderUsersTable(users);

        // Render properties table
        renderPropertiesTable(properties);

        // Render transfers table
        renderTransfersTable(transfers);

        // Render complaints table if on complaints tab
        if (document.getElementById('complaintsTable')) {
            renderComplaintsTable();
        }

        // Load analytics data
        loadAnalyticsData(users, properties);

    } catch (error) {
        console.error('Failed to load dashboard data:', error);
        showToast('Failed to load dashboard data', 'error');
    }
}

function updateStats(users, properties, transfers) {
    const totalUsersElement = document.getElementById('totalUsers');
    if (totalUsersElement) {
        totalUsersElement.textContent = users.length;
    }

    const totalPropertiesElement = document.getElementById('totalProperties');
    if (totalPropertiesElement) {
        totalPropertiesElement.textContent = properties.length;
    }

    const totalTransfersElement = document.getElementById('totalTransfers');
    if (totalTransfersElement) {
        totalTransfersElement.textContent = transfers.length;
    }

    const activeSessionsElement = document.getElementById('activeSessions');
    if (activeSessionsElement) {
        // For now, set to 0 since we don't track active sessions
        activeSessionsElement.textContent = '0';
    }
}

function loadAnalyticsData(users, properties) {
    const analyticsContent = document.getElementById('analyticsContent');
    if (!analyticsContent) return;

    // Calculate analytics
    const totalUsers = users.length;
    const totalProperties = properties.length;
    const registeredProperties = properties.filter(p => p.status === 'registered').length;
    const pendingProperties = properties.filter(p => p.status === 'pending_verification').length;
    const userRoles = {
        user: users.filter(u => u.role === 'user').length,
        commissioner: users.filter(u => u.role === 'commissioner').length,
        admin: users.filter(u => u.role === 'admin').length
    };
    const propertyTypes = {};
    properties.forEach(p => {
        propertyTypes[p.type] = (propertyTypes[p.type] || 0) + 1;
    });

    const analyticsHTML = `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <!-- User Analytics -->
            <div class="bg-white p-6 rounded-lg border border-gray-200">
                <h3 class="text-lg font-semibold text-gray-800 mb-4">User Analytics</h3>
                <div class="space-y-3">
                    <div class="flex justify-between">
                        <span class="text-gray-600">Total Users:</span>
                        <span class="font-semibold">${totalUsers}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-600">Regular Users:</span>
                        <span class="font-semibold text-blue-600">${userRoles.user}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-600">Commissioners:</span>
                        <span class="font-semibold text-green-600">${userRoles.commissioner}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-600">Administrators:</span>
                        <span class="font-semibold text-red-600">${userRoles.admin}</span>
                    </div>
                </div>
            </div>

            <!-- Property Analytics -->
            <div class="bg-white p-6 rounded-lg border border-gray-200">
                <h3 class="text-lg font-semibold text-gray-800 mb-4">Property Analytics</h3>
                <div class="space-y-3">
                    <div class="flex justify-between">
                        <span class="text-gray-600">Total Properties:</span>
                        <span class="font-semibold">${totalProperties}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-600">Registered:</span>
                        <span class="font-semibold text-green-600">${registeredProperties}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-600">Pending Verification:</span>
                        <span class="font-semibold text-yellow-600">${pendingProperties}</span>
                    </div>
                </div>
            </div>

            <!-- Property Types Chart -->
            <div class="bg-white p-6 rounded-lg border border-gray-200 md:col-span-2">
                <h3 class="text-lg font-semibold text-gray-800 mb-4">Property Types Distribution</h3>
                <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                    ${Object.entries(propertyTypes).map(([type, count]) => `
                        <div class="text-center p-3 bg-gray-50 rounded">
                            <div class="text-2xl font-bold text-[#53d22c]">${count}</div>
                            <div class="text-sm text-gray-600">${type}</div>
                        </div>
                    `).join('')}
                </div>
            </div>

            <!-- System Health -->
            <div class="bg-white p-6 rounded-lg border border-gray-200 md:col-span-2">
                <h3 class="text-lg font-semibold text-gray-800 mb-4">System Health</h3>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div class="text-center p-4 bg-green-50 rounded">
                        <div class="text-2xl font-bold text-green-600">${Math.round((registeredProperties / totalProperties) * 100)}%</div>
                        <div class="text-sm text-gray-600">Registration Rate</div>
                    </div>
                    <div class="text-center p-4 bg-blue-50 rounded">
                        <div class="text-2xl font-bold text-blue-600">${Math.round((userRoles.user / totalUsers) * 100)}%</div>
                        <div class="text-sm text-gray-600">Active Users</div>
                    </div>
                    <div class="text-center p-4 bg-yellow-50 rounded">
                        <div class="text-2xl font-bold text-yellow-600">${pendingProperties}</div>
                        <div class="text-sm text-gray-600">Pending Approvals</div>
                    </div>
                </div>
            </div>
        </div>
    `;

    analyticsContent.innerHTML = analyticsHTML;
}

// --- Chart.js Analytics Integration ---
let usersChart, propertiesChart, revenueChart;

async function fetchAnalyticsData(endpoint) {
    const res = await fetch(`/api/analytics/${endpoint}`);
    if (!res.ok) throw new Error(`Failed to fetch ${endpoint}`);
    return await res.json();
}

async function renderAnalyticsCharts() {
    // Check if canvases exist
    const usersCanvas = document.getElementById('usersChart');
    const propertiesCanvas = document.getElementById('propertiesChart');
    const revenueCanvas = document.getElementById('revenueChart');
    if (!usersCanvas || !propertiesCanvas || !revenueCanvas) {
        setTimeout(renderAnalyticsCharts, 100);
        return;
    }

    // Fetch all analytics data in parallel
    const [users, properties, revenue] = await Promise.all([
        fetchAnalyticsData('users'),
        fetchAnalyticsData('properties'),
        fetchAnalyticsData('revenue')
    ]);

    // Users Chart
    if (!usersChart) {
        usersChart = new Chart(usersCanvas.getContext('2d'), {
            type: 'line',
            data: {
                labels: users.labels,
                datasets: [{
                    label: 'Users',
                    data: users.data,
                    backgroundColor: 'rgba(83, 210, 44, 0.5)',
                    borderColor: 'rgba(83, 210, 44, 1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true } }
            }
        });
    } else {
        usersChart.data.labels = users.labels;
        usersChart.data.datasets[0].data = users.data;
        usersChart.update();
    }

    // Properties Chart
    if (!propertiesChart) {
        propertiesChart = new Chart(propertiesCanvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels: properties.labels,
                datasets: [{
                    label: 'Properties',
                    data: properties.data,
                    backgroundColor: 'rgba(73, 115, 156, 0.5)',
                    borderColor: 'rgba(73, 115, 156, 1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true } }
            }
        });
    } else {
        propertiesChart.data.labels = properties.labels;
        propertiesChart.data.datasets[0].data = properties.data;
        propertiesChart.update();
    }

    // Revenue Chart
    if (!revenueChart) {
        revenueChart = new Chart(revenueCanvas.getContext('2d'), {
            type: 'line',
            data: {
                labels: revenue.labels,
                datasets: [{
                    label: 'Revenue ($)',
                    data: revenue.data,
                    backgroundColor: 'rgba(255, 206, 86, 0.5)',
                    borderColor: 'rgba(255, 206, 86, 1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true } }
            }
        });
    } else {
        revenueChart.data.labels = revenue.labels;
        revenueChart.data.datasets[0].data = revenue.data;
        revenueChart.update();
    }
}

function renderUsersTable(users) {
    const table = document.getElementById('usersTable');
    if (!table) return;

    // Clear existing content
    table.innerHTML = '';

    // Create table container
    const tableContainer = document.createElement('div');
    tableContainer.className = 'shadow overflow-hidden border-b border-gray-200 sm:rounded-lg';

    // Create table
    const tableEl = document.createElement('table');
    tableEl.className = 'min-w-full divide-y divide-gray-200';

    // Create table header
    const thead = document.createElement('thead');
    thead.className = 'bg-gray-50';
    thead.innerHTML = `
        <tr>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
            <th scope="col" class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
        </tr>
    `;

    // Create table body
    const tbody = document.createElement('tbody');
    tbody.className = 'bg-white divide-y divide-gray-200';

    // Add rows for each user
    users.forEach(user => {
        const row = document.createElement('tr');
        row.className = 'hover:bg-gray-50';

        // Format role for display
        const roleBadge = user.role === 'admin' ?
            '<span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">Admin</span>' :
            user.role === 'commissioner' ?
                '<span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">Commissioner</span>' :
                '<span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">User</span>';

        // Action buttons
        const actions = `
            <div class="flex justify-end space-x-2">
                <button onclick="changeUserRole('${user.id}')" 
                        class="inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded text-indigo-700 bg-indigo-100 hover:bg-indigo-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                    Edit Role
                </button>
                <button onclick="deleteUser('${user.id}')" 
                        class="inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded text-red-700 bg-red-100 hover:bg-red-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500">
                    Delete
                </button>
            </div>
        `;

        row.innerHTML = `
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${user.id}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${user.first_name || ''} ${user.last_name || ''}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${user.email}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm">${roleBadge}</td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                ${actions}
            </td>
        `;
        tbody.appendChild(row);
    });

    // Add table to DOM
    tableEl.appendChild(thead);
    tableEl.appendChild(tbody);
    tableContainer.appendChild(tableEl);
    table.appendChild(tableContainer);

    // If no users, show message
    if (users.length === 0) {
        const emptyRow = document.createElement('div');
        emptyRow.className = 'text-center py-4 text-gray-500';
        emptyRow.textContent = 'No users found';
        table.appendChild(emptyRow);
    }
}

function renderPropertiesTable(properties) {
    // ... (rest of the code remains the same)
    const container = document.getElementById('propertiesTable');
    if (!container) return;

    if (properties.length === 0) {
        container.innerHTML = '<p class="text-gray-500">No properties found.</p>';
        return;
    }

    const tableHTML = `
        <table class="min-w-full bg-white border border-gray-300">
            <thead>
                <tr class="bg-gray-50">
                    <th class="px-4 py-2 text-left">Property ID</th>
                    <th class="px-4 py-2 text-left">Address</th>
                    <th class="px-4 py-2 text-left">Size</th>
                    <th class="px-4 py-2 text-left">Type</th>
                    <th class="px-4 py-2 text-left">Status</th>
                    <th class="px-4 py-2 text-left">Actions</th>
                </tr>
            </thead>
            <tbody>
                ${properties.map(prop => `
                    <tr class="border-t border-gray-200">
                        <td class="px-4 py-2">${prop.property_id}</td>
                        <td class="px-4 py-2">${prop.address}</td>
                        <td class="px-4 py-2">${prop.size}</td>
                        <td class="px-4 py-2">${prop.type}</td>
                        <td class="px-4 py-2">
                            <span class="px-2 py-1 rounded text-xs ${prop.status === 'registered' ? 'bg-green-100 text-green-800' :
            'bg-yellow-100 text-yellow-800'
        }">${prop.status}</span>
                        </td>
                        <td class="px-4 py-2">
                            <button onclick="viewProperty(${prop.id})" class="text-blue-600 hover:underline mr-2">View</button>
                            <button onclick="deleteProperty('${prop.property_id}')" class="text-red-600 hover:underline">Delete</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    container.innerHTML = tableHTML;
}

function renderTransfersTable(transfers) {
    const container = document.getElementById('transfersTable');
    if (!container) return;

    if (transfers.length === 0) {
        container.innerHTML = '<p class="text-gray-500">No transfer history found.</p>';
        return;
    }

    const tableHTML = `
        <table class="min-w-full bg-white border border-gray-300">
            <thead>
                <tr class="bg-gray-50">
                    <th class="px-4 py-2 text-left">Property ID</th>
                    <th class="px-4 py-2 text-left">Property Address</th>
                    <th class="px-4 py-2 text-left">From User</th>
                    <th class="px-4 py-2 text-left">To User</th>
                    <th class="px-4 py-2 text-left">Transfer Date</th>
                    <th class="px-4 py-2 text-left">Status</th>
                </tr>
            </thead>
            <tbody>
                ${transfers.map(transfer => `
                    <tr class="border-t border-gray-200">
                        <td class="px-4 py-2">${transfer.property_id || 'N/A'}</td>
                        <td class="px-4 py-2">${transfer.property_address || 'N/A'}</td>
                        <td class="px-4 py-2">${transfer.from_first_name || ''} ${transfer.from_last_name || ''} (${transfer.from_username || 'N/A'})</td>
                        <td class="px-4 py-2">${transfer.to_first_name || ''} ${transfer.to_last_name || ''} (${transfer.to_username || 'N/A'})</td>
                        <td class="px-4 py-2">${transfer.created_at ? new Date(transfer.created_at).toLocaleDateString() : 'N/A'}</td>
                        <td class="px-4 py-2">
                            <span class="px-2 py-1 rounded text-xs ${transfer.status === 'approved' ? 'bg-green-100 text-green-800' :
            transfer.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                'bg-gray-100 text-gray-800'
        }">${transfer.status || 'Unknown'}</span>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    container.innerHTML = tableHTML;
}

// Ownership history functionality removed to prevent 404 errors

function setupEventListeners() {
    // Refresh button
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadDashboardData);
    }

    // Tab navigation
    const tabButtons = document.querySelectorAll('[data-tab]');
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.getAttribute('data-tab');
            showTab(tabName);
        });
    });

    // Complaints refresh button
    const refreshComplaintsBtn = document.getElementById('refreshComplaintsBtn');
    if (refreshComplaintsBtn) {
        refreshComplaintsBtn.addEventListener('click', renderComplaintsTable);
    }
}

// --- Tab Switching Logic ---
function showTab(tab) {
    // Hide all tab contents
    document.querySelectorAll('.tab-content').forEach(content => {
        content.style.display = 'none';
    });

    // Show the selected tab content
    const selectedTab = document.getElementById(tab);
    if (selectedTab) {
        selectedTab.style.display = 'block';
    }

    // Update active tab styling
    document.querySelectorAll('.tab-button').forEach(button => {
        button.classList.remove('border-b-2', 'border-[#53d22c]', 'text-[#53d22c]');
        button.classList.add('text-gray-500', 'hover:text-gray-700');
    });

    const activeButton = document.querySelector(`.tab-button[onclick*="showTab('${tab}')"]`);
    if (activeButton) {
        activeButton.classList.add('border-b-2', 'border-[#53d22c]', 'text-[#53d22c]');
        activeButton.classList.remove('text-gray-500', 'hover:text-gray-700');
    }

    // If showing complaints tab, make sure to load complaints
    if (tab === 'complaints') {
        // Set a small timeout to ensure the tab is visible before rendering
        setTimeout(async () => {
            try {
                await renderComplaintsTable();
            } catch (error) {
                console.error('Error loading complaints:', error);
                const container = document.getElementById('complaintsTable');
                if (container) {
                    container.innerHTML = `
                        <div class="p-4 bg-red-50 text-red-700 rounded">
                            <p class="font-medium">Failed to load complaints</p>
                            <p class="text-sm">${error.message || 'Please try again later'}</p>
                        </div>
                    `;
                }
            }
        }, 100);
    }
}

let complaintsFilterEmail = '';

async function renderComplaintsTable() {
    const container = document.getElementById('complaintsTable');
    if (!container) {
        console.error('Complaints table container not found');
        return;
    }

    // Show loading state
    container.innerHTML = `
        <div class="flex justify-center items-center h-64">
            <div class="animate-pulse flex flex-col items-center">
                <div class="w-10 h-10 bg-gray-200 rounded-full mb-2"></div>
                <div class="text-gray-500">Loading complaints...</div>
            </div>
        </div>
    `;

    // Filter input with improved styling
    const filterHTML = `
        <div class="bg-white p-4 rounded-lg shadow-sm border border-gray-100 mb-6">
            <div class="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
                <div class="flex-1 w-full">
                    <label for="complaintsFilterInput" class="block text-sm font-medium text-gray-700 mb-1">Filter by Email</label>
                    <div class="relative">
                        <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <svg class="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                                <path fill-rule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clip-rule="evenodd" />
                            </svg>
                        </div>
                        <input 
                            id="complaintsFilterInput" 
                            type="email" 
                            placeholder="Enter email to filter..." 
                            class="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-[#53d22c] focus:border-[#53d22c] sm:text-sm"
                            value="${complaintsFilterEmail || ''}" 
                        />
                    </div>
                </div>
                <div class="flex gap-2 w-full sm:w-auto">
                    <button 
                        id="complaintsFilterBtn" 
                        class="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-[#53d22c] hover:bg-[#44b71f] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#53d22c] transition-colors"
                    >
                        <svg class="-ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M3 3a1 1 0 011-1h12a1 1 0 011 1v3a1 1 0 01-.293.707L12 11.414V15a1 1 0 01-.293.707l-2 2A1 1 0 019 17v-5.586L3.293 7.707A1 1 0 013 7V3z" clip-rule="evenodd" />
                        </svg>
                        Filter
                    </button>
                    <button 
                        id="complaintsClearFilterBtn" 
                        class="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#53d22c] transition-colors"
                    >
                        <svg class="-ml-1 mr-2 h-4 w-4 text-gray-500" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" />
                        </svg>
                        Clear
                    </button>
                </div>
            </div>
        </div>
    `;
    // Fetch complaints from backend
    let complaints = [];
    try {
        let url = '/api/complaints';
        if (complaintsFilterEmail) url += `?email=${encodeURIComponent(complaintsFilterEmail)}`;
        const res = await fetch(url);
        const data = await res.json();
        complaints = data.complaints || [];
    } catch (e) {
        container.innerHTML = `
            ${filterHTML}
            <div class="bg-red-50 border-l-4 border-red-400 p-4 rounded">
                <div class="flex">
                    <div class="flex-shrink-0">
                        <svg class="h-5 w-5 text-red-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd" />
                        </svg>
                    </div>
                    <div class="ml-3">
                        <p class="text-sm text-red-700">
                            Failed to load complaints. Please try again later.
                        </p>
                    </div>
                </div>
            </div>
        `;
        return;
    }

    if (complaints.length === 0) {
        container.innerHTML = `
            ${filterHTML}
            <div class="text-center py-12 bg-white rounded-lg border-2 border-dashed border-gray-200">
                <svg class="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <h3 class="mt-2 text-sm font-medium text-gray-900">No complaints found</h3>
                <p class="mt-1 text-sm text-gray-500">
                    ${complaintsFilterEmail ? 'No complaints match your filter.' : 'Get started by submitting a complaint from the support page.'}
                </p>
            </div>
        `;
        return;
    }

    const complaintsHTML = complaints.map(complaint => `
        <div class="bg-white overflow-hidden shadow-sm rounded-lg border border-gray-200 hover:shadow-md transition-shadow duration-200">
            <div class="p-5">
                <div class="flex items-start justify-between">
                    <div class="flex-1 min-w-0">
                        <div class="flex items-center gap-2">
                            <h3 class="text-lg font-medium text-gray-900 truncate">${complaint.subject || 'No Subject'}</h3>
                            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${complaint.status === 'resolved'
            ? 'bg-green-100 text-green-800'
            : 'bg-yellow-100 text-yellow-800'
        }">
                                ${complaint.status || 'pending'}
                            </span>
                        </div>
                        <p class="mt-1 text-sm text-gray-500">
                            <span class="font-medium">From:</span> ${complaint.email}
                            <span class="mx-2">•</span>
                            <time datetime="${complaint.date}">
                                ${complaint.date ? new Date(complaint.date).toLocaleString() : 'Unknown date'}
                            </time>
                        </p>
                        <div class="mt-3 text-sm text-gray-700">
                            <p>${complaint.message || 'No message content.'}</p>
                        </div>
                    </div>
                    <div class="ml-4 flex-shrink-0 flex space-x-2">
                        <button 
                            onclick="markComplaintResolved(${complaint.id}, '${complaint.status === 'resolved' ? 'pending' : 'resolved'}')"
                            class="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-full shadow-sm text-white ${complaint.status === 'resolved'
            ? 'bg-yellow-600 hover:bg-yellow-700'
            : 'bg-green-600 hover:bg-green-700'
        } focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                        >
                            ${complaint.status === 'resolved' ? 'Reopen' : 'Mark Resolved'}
                        </button>
                        <button 
                            onclick="deleteComplaint(${complaint.id})"
                            class="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-xs font-medium rounded-full text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                        >
                            Delete
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `).join('');

    const tableHTML = `
        ${filterHTML}
        <div class="space-y-4">
            ${complaintsHTML}
        </div>
        <div class="mt-4 flex items-center justify-between text-sm text-gray-500">
            <div>
                Showing <span class="font-medium">${complaints.length}</span> of <span class="font-medium">${complaints.length}</span> complaints
            </div>
        </div>
    `;
    container.innerHTML = tableHTML;
    // Add filter event listeners
    document.getElementById('complaintsFilterBtn').onclick = () => {
        complaintsFilterEmail = document.getElementById('complaintsFilterInput').value.trim();
        renderComplaintsTable();
    };
    document.getElementById('complaintsClearFilterBtn').onclick = () => {
        complaintsFilterEmail = '';
        renderComplaintsTable();
    };
}

// Add global functions for actions
window.deleteComplaint = async function (id) {
    if (!confirm('Delete this complaint?')) return;
    await fetch(`/api/complaints/${id}`, { method: 'DELETE' });
    renderComplaintsTable();
}
window.markComplaintResolved = async function (id, status) {
    await fetch(`/api/complaints/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
    });
    renderComplaintsTable();
}

// User management functions
async function editUser(userId) {
    try {
        const result = await API.getUserById(userId);
        if (result) {
            showEditUserModal(result);
        } else {
            showToast('Failed to load user data', 'error');
        }
    } catch (error) {
        console.error('Error loading user data:', error);
        showToast('Error loading user data. Please try again.', 'error');
    }
}

async function changeUserRole(userId) {
    try {
        // Get current user data to show current role
        const currentUser = await API.getUserById(userId);
        if (!currentUser) {
            showToast('Failed to load user data', 'error');
            return;
        }

        // Create a modal for role selection
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
        modal.innerHTML = `
            <div class="bg-white rounded-lg p-6 w-full max-w-md">
                <h3 class="text-lg font-medium text-gray-900 mb-4">Change User Role</h3>
                <p class="text-sm text-gray-500 mb-4">
                    Changing role for: <span class="font-medium">${currentUser.first_name || ''} ${currentUser.last_name || ''}</span>
                    <br>Current role: <span class="font-medium">${currentUser.role}</span>
                </p>
                <div class="space-y-2 mb-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Select New Role</label>
                    <select id="roleSelect" class="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md">
                        <option value="user" ${currentUser.role === 'user' ? 'selected' : ''}>User</option>
                        <option value="commissioner" ${currentUser.role === 'commissioner' ? 'selected' : ''}>Commissioner</option>
                        <option value="admin" ${currentUser.role === 'admin' ? 'selected' : ''}>Administrator</option>
                    </select>
                </div>
                <div class="flex justify-end space-x-3">
                    <button type="button" onclick="this.closest('div[role=dialog]').remove()" class="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                        Cancel
                    </button>
                    <button type="button" onclick="confirmRoleChange('${userId}')" class="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                        Update Role
                    </button>
                </div>
            </div>
        `;
        modal.setAttribute('role', 'dialog');
        document.body.appendChild(modal);

        // Add global function for the confirm button
        window.confirmRoleChange = async (id) => {
            const roleSelect = document.getElementById('roleSelect');
            const newRole = roleSelect.value;

            try {
                const result = await API.changeUserRole(id, newRole);
                console.log('Role change result:', result);
                if (result && result.success) {
                    showToast(`User role updated to ${newRole}`, 'success');
                    loadDashboardData();
                } else {
                    const errorMsg = result ? (result.error || 'Failed to update role') : 'No response from server';
                    console.error('Role update failed:', errorMsg);
                    showToast(errorMsg, 'error');
                }
            } catch (error) {
                console.error('Error updating user role:', error);
                showToast(error.message || 'Error updating user role. Please try again.', 'error');
            } finally {
                if (modal && modal.remove) modal.remove();
                delete window.confirmRoleChange;
            }
        };
    } catch (error) {
        console.error('Error initializing role change:', error);
        showToast('Error initializing role change. Please try again.', 'error');
    }
}

async function deleteUser(userId) {
    try {
        // Get user data for confirmation message
        const user = await API.getUserById(userId);
        if (!user) {
            showToast('User not found', 'error');
            return;
        }

        // Create a confirmation modal
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
        modal.innerHTML = `
            <div class="bg-white rounded-lg p-6 w-full max-w-md">
                <div class="sm:flex sm:items-start">
                    <div class="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-red-100 sm:mx-0 sm:h-10 sm:w-10">
                        <svg class="h-6 w-6 text-red-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <div class="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left">
                        <h3 class="text-lg leading-6 font-medium text-gray-900">Delete User</h3>
                        <div class="mt-2">
                            <p class="text-sm text-gray-500">
                                Are you sure you want to delete <span class="font-medium">${user.first_name || ''} ${user.last_name || ''}</span>? This action cannot be undone.
                            </p>
                        </div>
                    </div>
                </div>
                <div class="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse">
                    <button type="button" onclick="confirmDelete('${userId}')" class="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 sm:ml-3 sm:w-auto sm:text-sm">
                        Delete
                    </button>
                    <button type="button" onclick="this.closest('div[role=dialog]').remove()" class="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:w-auto sm:text-sm">
                        Cancel
                    </button>
                </div>
            </div>
        `;
        modal.setAttribute('role', 'dialog');
        document.body.appendChild(modal);

        // Add global function for the confirm button
        window.confirmDelete = async (id) => {
            try {
                const result = await API.deleteUser(id);
                console.log('Delete user result:', result);
                if (result && result.success) {
                    showToast('User deleted successfully', 'success');
                    loadDashboardData();
                } else {
                    const errorMsg = result ? (result.error || 'Failed to delete user') : 'No response from server';
                    console.error('User deletion failed:', errorMsg);
                    showToast(errorMsg, 'error');
                }
            } catch (error) {
                console.error('Error deleting user:', error);
                showToast(error.message || 'Error deleting user. Please try again.', 'error');
            } finally {
                if (modal && modal.remove) modal.remove();
                delete window.confirmDelete;
            }
        };
    } catch (error) {
        console.error('Error initializing user deletion:', error);
        showToast('Error initializing user deletion. Please try again.', 'error');
    }
}

// Property management functions
async function viewProperty(propertyId) {
    try {
        const result = await API.getPropertyById(propertyId);
        if (result.success) {
            showPropertyModal(result.property);
        } else {
            showToast('Failed to load property data', 'error');
        }
    } catch (error) {
        showToast('Error loading property data', 'error');
    }
}

async function deleteProperty(propertyId) {
    if (confirm('Are you sure you want to delete this property?')) {
        try {
            const result = await API.deleteProperty(propertyId);
            if (result.success) {
                showToast('Property deleted successfully');
                loadDashboardData();
            } else {
                showToast(result.error || 'Failed to delete property', 'error');
            }
        } catch (error) {
            showToast('Error deleting property', 'error');
        }
    }
}

// Modal functions
function showEditUserModal(user) {
    const modalContent = `
        <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div class="bg-white rounded-lg p-6 max-w-md w-full mx-4">
                <div class="flex justify-between items-center mb-4">
                    <h2 class="text-xl font-bold">Edit User</h2>
                    <button onclick="closeModal()" class="text-gray-500 hover:text-gray-700">&times;</button>
                </div>
                <form onsubmit="submitEditUser(event, ${user.id})" class="space-y-4">
                    <div>
                        <label class="block text-sm font-medium mb-1">First Name</label>
                        <input type="text" name="firstName" value="${user.first_name || ''}" class="w-full p-2 border border-gray-300 rounded" required>
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1">Last Name</label>
                        <input type="text" name="lastName" value="${user.last_name || ''}" class="w-full p-2 border border-gray-300 rounded" required>
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1">Phone</label>
                        <input type="text" name="phone" value="${user.phone || ''}" class="w-full p-2 border border-gray-300 rounded">
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1">Address</label>
                        <input type="text" name="address" value="${user.address || ''}" class="w-full p-2 border border-gray-300 rounded">
                    </div>
                    <div class="flex justify-end space-x-2">
                        <button type="button" onclick="closeModal()" class="px-4 py-2 text-gray-600 border border-gray-300 rounded hover:bg-gray-50">Cancel</button>
                        <button type="submit" class="px-4 py-2 bg-[#53d22c] text-white rounded hover:bg-[#44b71f]">Update</button>
                    </div>
                </form>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalContent);
}

function showPropertyModal(property) {
    // Parse JSON fields safely
    let ownerDetails = null;
    let documents = null;

    try {
        ownerDetails = property.owner_details ? JSON.parse(property.owner_details) : null;
    } catch (e) {
        console.warn('Failed to parse owner_details:', e);
    }

    try {
        documents = property.documents ? JSON.parse(property.documents) : null;
    } catch (e) {
        console.warn('Failed to parse documents:', e);
    }

    // Build owner details section
    const ownerDetailsHtml = ownerDetails ? `
        <div class="bg-gray-50 p-4 rounded-lg">
            <h4 class="font-semibold text-gray-800 mb-3">Owner Information</h4>
            <div class="grid grid-cols-2 gap-3 text-sm">
                ${ownerDetails.fullName ? `<div><strong>Full Name:</strong> ${ownerDetails.fullName}</div>` : ''}
                ${ownerDetails.email ? `<div><strong>Email:</strong> ${ownerDetails.email}</div>` : ''}
                ${ownerDetails.phone ? `<div><strong>Phone:</strong> ${ownerDetails.phone}</div>` : ''}
                ${ownerDetails.address ? `<div><strong>Address:</strong> ${ownerDetails.address}</div>` : ''}
                ${ownerDetails.idNumber ? `<div><strong>ID Number:</strong> ${ownerDetails.idNumber}</div>` : ''}
                ${ownerDetails.acquisitionDate ? `<div><strong>Acquisition Date:</strong> ${new Date(ownerDetails.acquisitionDate).toLocaleDateString()}</div>` : ''}
                ${ownerDetails.acquisitionMethod ? `<div><strong>Acquisition Method:</strong> ${ownerDetails.acquisitionMethod}</div>` : ''}
            </div>
        </div>
    ` : '';

    // Build documents section
    const documentsHtml = documents ? `
        <div class="bg-blue-50 p-4 rounded-lg">
            <h4 class="font-semibold text-gray-800 mb-3">Uploaded Documents</h4>
            <div class="space-y-2">
                ${documents.sitePlan ? `
                    <div class="flex items-center justify-between bg-white p-3 rounded border">
                        <div class="flex items-center">
                            <svg class="w-5 h-5 text-red-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                <path fill-rule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clip-rule="evenodd"></path>
                            </svg>
                            <span class="font-medium">Site Plan</span>
                        </div>
                        <button onclick="viewDocument('${documents.sitePlan.filename}')" class="bg-[#53d22c] text-white px-3 py-1 rounded text-sm hover:bg-[#44b71f] transition">
                            View Document
                        </button>
                    </div>
                ` : ''}
                ${documents.indenture ? `
                    <div class="flex items-center justify-between bg-white p-3 rounded border">
                        <div class="flex items-center">
                            <svg class="w-5 h-5 text-red-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                <path fill-rule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clip-rule="evenodd"></path>
                            </svg>
                            <span class="font-medium">Indenture Document</span>
                        </div>
                        <button onclick="viewDocument('${documents.indenture.filename}')" class="bg-[#53d22c] text-white px-3 py-1 rounded text-sm hover:bg-[#44b71f] transition">
                            View Document
                        </button>
                    </div>
                ` : ''}
                ${!documents.sitePlan && !documents.indenture ? '<p class="text-gray-500 text-sm">No documents uploaded</p>' : ''}
            </div>
        </div>
    ` : '';

    // Build approval actions for pending properties
    const approvalActionsHtml = property.status === 'pending_verification' ? `
        <div class="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
            <h4 class="font-semibold text-gray-800 mb-3">Commissioner Actions</h4>
            <div class="flex gap-3">
                <button onclick="approveProperty('${property.property_id}')" class="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition">
                    ✓ Approve Property
                </button>
                <button onclick="rejectProperty('${property.property_id}')" class="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 transition">
                    ✗ Reject Property
                </button>
            </div>
        </div>
    ` : '';

    const modalContent = `
        <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onclick="closeModal()">
            <div class="bg-white rounded-lg p-6 max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto" onclick="event.stopPropagation()">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-2xl font-bold text-gray-800">Property Details - Commissioner Review</h2>
                    <button onclick="closeModal()" class="text-gray-500 hover:text-gray-700 text-2xl">&times;</button>
                </div>
                
                <div class="space-y-6">
                    <!-- Basic Property Information -->
                    <div class="bg-white border border-gray-200 p-4 rounded-lg">
                        <h3 class="font-bold text-lg text-gray-800 mb-4">Basic Property Information</h3>
                        <div class="grid grid-cols-2 gap-4">
                            <div><strong>Property ID:</strong> ${property.property_id}</div>
                            <div><strong>Status:</strong> <span class="font-medium px-2 py-1 rounded ${property.status === 'registered' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}">${property.status.replace('_', ' ').toUpperCase()}</span></div>
                            <div><strong>Address:</strong> ${property.address}</div>
                            <div><strong>Size:</strong> ${property.size}</div>
                            <div><strong>Type:</strong> ${property.type}</div>
                            <div><strong>Owner ID:</strong> ${property.owner_id}</div>
                            <div><strong>Created:</strong> ${new Date(property.created_at).toLocaleDateString()}</div>
                            ${property.description ? `<div class="col-span-2"><strong>Description:</strong> ${property.description}</div>` : ''}
                        </div>
                    </div>

                    <!-- Owner Details -->
                    ${ownerDetailsHtml}

                    <!-- Documents -->
                    ${documentsHtml}

                    <!-- Additional Notes -->
                    ${property.additional_notes ? `
                        <div class="bg-gray-50 p-4 rounded-lg">
                            <h4 class="font-semibold text-gray-800 mb-3">Additional Notes</h4>
                            <p class="text-gray-700">${property.additional_notes}</p>
                        </div>
                    ` : ''}

                    <!-- Property Location Map -->
                    <div class="bg-gray-50 p-4 rounded-lg">
                        <h4 class="font-semibold text-gray-800 mb-3">Property Location & Boundaries</h4>
                        <div class="border border-gray-300 rounded-lg overflow-hidden">
                            <div id="commissionerPropertyMap" class="w-full h-80"></div>
                        </div>
                        <p class="text-xs text-gray-500 mt-2">
                            Interactive map showing property location and boundaries (if provided during registration)
                        </p>
                    </div>

                    <!-- Commissioner Actions -->
                    ${approvalActionsHtml}
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalContent);

    // Initialize map for commissioner review
    setTimeout(() => {
        initCommissionerPropertyMap(property);
    }, 100);
}

async function submitEditUser(e, userId) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const userData = {
        firstName: formData.get('firstName'),
        lastName: formData.get('lastName'),
        phone: formData.get('phone'),
        address: formData.get('address')
    };

    try {
        const result = await API.updateUserByAdmin(userId, userData);
        if (result.success) {
            showToast('User updated successfully');
            closeModal();
            loadDashboardData();
        } else {
            showToast(result.error || 'Failed to update user', 'error');
        }
    } catch (error) {
        showToast('Error updating user', 'error');
    }
}

function closeModal() {
    const modal = document.querySelector('.fixed.inset-0');
    if (modal) {
        modal.remove();
    }
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `fixed top-4 right-4 px-6 py-3 rounded-lg text-white font-medium z-50 transition-opacity duration-300 ${type === 'success' ? 'bg-green-500' :
            type === 'error' ? 'bg-red-500' :
                type === 'warning' ? 'bg-yellow-500' :
                    'bg-blue-500'
        }`;
    toast.textContent = message;

    document.body.appendChild(toast);

    // Auto remove after 3 seconds
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }, 3000);
}

// Document viewing function for commissioners
function viewDocument(filename) {
    if (!filename) {
        showToast('Document filename not available', 'error');
        return;
    }

    // Open document in new tab with authentication
    const documentUrl = `/api/uploads/documents/${filename}`;
    window.open(documentUrl, '_blank');
}

// Property approval function for commissioners
async function approveProperty(propertyId) {
    if (!confirm('Are you sure you want to approve this property registration?')) {
        return;
    }

    try {
        const response = await fetch(`/api/properties/${propertyId}/approve`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        const result = await response.json();

        if (result.success) {
            showToast('Property approved successfully', 'success');
            closeModal();
            // Reload dashboard data to reflect changes
            await loadDashboardData();
        } else {
            showToast(result.error || 'Failed to approve property', 'error');
        }
    } catch (error) {
        console.error('Error approving property:', error);
        showToast('Failed to approve property', 'error');
    }
}

// Property rejection function for commissioners
async function rejectProperty(propertyId) {
    const reason = prompt('Please provide a reason for rejection (optional):');
    if (reason === null) return; // User cancelled

    if (!confirm('Are you sure you want to reject this property registration?')) {
        return;
    }

    try {
        const response = await fetch(`/api/properties/${propertyId}/reject`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ reason: reason || 'No reason provided' })
        });

        const result = await response.json();

        if (result.success) {
            showToast('Property rejected', 'warning');
            closeModal();
            // Reload dashboard data to reflect changes
            await loadDashboardData();
        } else {
            showToast(result.error || 'Failed to reject property', 'error');
        }
    } catch (error) {
        console.error('Error rejecting property:', error);
        showToast('Failed to reject property', 'error');
    }
}

// Initialize property map for commissioner review
let commissionerPropertyMap = null;

function initCommissionerPropertyMap(property) {
    const mapElement = document.getElementById('commissionerPropertyMap');
    if (!mapElement) return;

    // Clear any existing map and reset container
    if (commissionerPropertyMap) {
        commissionerPropertyMap.remove();
        commissionerPropertyMap = null;
    }

    // Clear the map container HTML to prevent reuse issues
    mapElement.innerHTML = '';
    mapElement._leaflet_id = null;

    // Parse GPS coordinates/map data if available
    let mapData = null;
    try {
        mapData = property.gps_coordinates ? JSON.parse(property.gps_coordinates) : null;
    } catch (e) {
        console.warn('Could not parse GPS coordinates:', e);
    }

    // Initialize map with default or stored coordinates
    const defaultCoords = mapData && mapData.center ? [mapData.center.lat, mapData.center.lng] : [6.5244, -3.3792];
    const defaultZoom = mapData && mapData.zoom ? mapData.zoom : 13;

    try {
        commissionerPropertyMap = L.map('commissionerPropertyMap').setView(defaultCoords, defaultZoom);
    } catch (error) {
        console.error('Error initializing commissioner map:', error);
        // If map initialization fails, try to recreate the container
        mapElement.innerHTML = '';
        mapElement._leaflet_id = null;
        commissionerPropertyMap = L.map('commissionerPropertyMap').setView(defaultCoords, defaultZoom);
    }

    // Add tile layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors'
    }).addTo(commissionerPropertyMap);

    let hasMapData = false;

    // Display property boundaries if available
    if (mapData) {
        // Add markers
        if (mapData.markers && mapData.markers.length > 0) {
            mapData.markers.forEach(marker => {
                L.marker([marker.lat, marker.lng], {
                    icon: new L.Icon({
                        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
                        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
                        iconSize: [25, 41],
                        iconAnchor: [12, 41],
                        popupAnchor: [1, -34],
                        shadowSize: [41, 41]
                    })
                }).addTo(commissionerPropertyMap)
                    .bindPopup(`
                    <div class="text-center">
                        <b>${property.address}</b><br>
                        <span class="text-sm text-gray-600">Property Marker</span><br>
                        <span class="text-xs text-green-600">ID: ${property.property_id}</span>
                    </div>
                  `);
            });
            hasMapData = true;
        }

        // Add property boundaries with enhanced styling for commissioner review
        if (mapData.boundaries && mapData.boundaries.length > 0) {
            mapData.boundaries.forEach(boundary => {
                if (boundary.type === 'polygon' && boundary.coordinates) {
                    const latLngs = boundary.coordinates.map(coord => [coord.lat, coord.lng]);

                    const polygon = L.polygon(latLngs, {
                        color: '#53d22c',
                        fillColor: '#53d22c',
                        fillOpacity: 0.3,
                        weight: 3,
                        dashArray: '5, 5' // Dashed line for commissioner review
                    }).addTo(commissionerPropertyMap);

                    polygon.bindPopup(`
                        <div class="text-center">
                            <b>${property.address}</b><br>
                            <span class="text-sm text-gray-600">Property Boundary</span><br>
                            <span class="text-xs text-green-600">Size: ${property.size}</span><br>
                            <span class="text-xs text-blue-600">Type: ${property.type}</span><br>
                            <span class="text-xs text-purple-600">Status: ${property.status.replace('_', ' ').toUpperCase()}</span>
                        </div>
                    `);

                    // Fit map to boundary with padding
                    commissionerPropertyMap.fitBounds(polygon.getBounds(), { padding: [30, 30] });
                }
            });
            hasMapData = true;
        }

        // If we have map data, center on it
        if (hasMapData && mapData.center) {
            commissionerPropertyMap.setView([mapData.center.lat, mapData.center.lng], mapData.zoom || 16);
        }
    }

    // Fallback: Try to geocode the address if no map data is available
    if (!hasMapData && property.address) {
        fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(property.address)}`)
            .then(response => response.json())
            .then(data => {
                if (data && data.length > 0) {
                    const { lat, lon } = data[0];
                    commissionerPropertyMap.setView([lat, lon], 15);

                    // Add a marker for the geocoded address
                    L.marker([lat, lon], {
                        icon: new L.Icon({
                            iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-orange.png',
                            shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
                            iconSize: [25, 41],
                            iconAnchor: [12, 41],
                            popupAnchor: [1, -34],
                            shadowSize: [41, 41]
                        })
                    }).addTo(commissionerPropertyMap)
                        .bindPopup(`
                        <div class="text-center">
                            <b>${property.address}</b><br>
                            <span class="text-sm text-gray-600">Approximate Location</span><br>
                            <span class="text-xs text-orange-600">Geocoded from address</span><br>
                            <span class="text-xs text-red-600">⚠️ No boundary data provided</span>
                        </div>
                      `)
                        .openPopup();
                }
            })
            .catch(error => console.error('Error geocoding address:', error));
    }

    // Add enhanced legend for commissioner review
    const legend = L.control({ position: 'bottomright' });
    legend.onAdd = function (map) {
        const div = L.DomUtil.create('div', 'leaflet-control-legend');
        div.innerHTML = `
            <div class="bg-white p-3 rounded shadow-lg text-xs border">
                <div class="font-semibold mb-2 text-gray-800">Commissioner Review</div>
                ${hasMapData ? `
                    <div class="flex items-center mb-1">
                        <div class="w-3 h-3 bg-green-500 opacity-30 border border-green-500 border-dashed mr-2"></div>
                        <span>Property Boundary</span>
                    </div>
                    <div class="flex items-center mb-1">
                        <div class="w-3 h-3 bg-green-600 rounded-full mr-2"></div>
                        <span>Property Marker</span>
                    </div>
                ` : `
                    <div class="flex items-center mb-1">
                        <div class="w-3 h-3 bg-orange-600 rounded-full mr-2"></div>
                        <span>Geocoded Location</span>
                    </div>
                    <div class="text-red-600 text-xs">⚠️ No boundary data</div>
                `}
                <div class="mt-2 pt-2 border-t border-gray-200">
                    <div class="text-xs text-gray-600">
                        Property ID: ${property.property_id}
                    </div>
                </div>
            </div>
        `;
        return div;
    };
    legend.addTo(commissionerPropertyMap);

    // Add measurement tools for commissioner
    const measureControl = L.control({ position: 'topleft' });
    measureControl.onAdd = function (map) {
        const div = L.DomUtil.create('div', 'leaflet-control-measure');
        div.innerHTML = `
            <div class="bg-white p-2 rounded shadow-lg">
                <div class="text-xs font-semibold text-gray-800 mb-1">Commissioner Tools</div>
                <button onclick="commissionerPropertyMap.setZoom(commissionerPropertyMap.getZoom() + 1)" 
                        class="block w-full text-xs bg-blue-500 text-white px-2 py-1 rounded mb-1 hover:bg-blue-600">
                    Zoom In
                </button>
                <button onclick="commissionerPropertyMap.setZoom(commissionerPropertyMap.getZoom() - 1)" 
                        class="block w-full text-xs bg-blue-500 text-white px-2 py-1 rounded hover:bg-blue-600">
                    Zoom Out
                </button>
            </div>
        `;

        // Prevent map interaction when using controls
        L.DomEvent.disableClickPropagation(div);

        return div;
    };
    measureControl.addTo(commissionerPropertyMap);
}