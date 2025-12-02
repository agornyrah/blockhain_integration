document.addEventListener('DOMContentLoaded', async () => {
    // Check authentication and commissioner role
    const user = await checkAuthOrRedirect();
    if (!user || user.role !== 'commissioner') {
        window.location.href = 'login.html';
        return;
    }

    // Populate commissioner info
    const commissionerNameElement = document.getElementById('commissionerName');
    if (commissionerNameElement) {
        commissionerNameElement.textContent = `${user.first_name || user.username} ${user.last_name || ''}`;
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
        const [pendingPropertiesResult, allPropertiesResult, usersResult] = await Promise.all([
            API.getPendingProperties(),
            API.getProperties(),
            API.getAllUsers()
        ]);

        // Update stats
        const pendingProperties = pendingPropertiesResult.success ? pendingPropertiesResult.properties : [];
        const allProperties = allPropertiesResult.success ? allPropertiesResult.properties : [];
        const users = usersResult.success ? usersResult.users : [];

        // Update dashboard stats
        updateStats(pendingProperties, allProperties, users);

        // Render pending properties table
        renderPendingPropertiesTable(pendingProperties);

        // Render all properties table
        renderAllPropertiesTable(allProperties);

        // Render users table
        renderUsersTable(users);

    } catch (error) {
        console.error('Failed to load dashboard data:', error);
        showToast('Failed to load dashboard data', 'error');
    }
}

function updateStats(pendingProperties, allProperties, users) {
    const pendingCountElement = document.getElementById('pendingCount');
    if (pendingCountElement) {
        pendingCountElement.textContent = pendingProperties.length;
    }

    const totalPropertiesElement = document.getElementById('totalProperties');
    if (totalPropertiesElement) {
        totalPropertiesElement.textContent = allProperties.length;
    }

    const approvedCountElement = document.getElementById('approvedCount');
    if (approvedCountElement) {
        approvedCountElement.textContent = allProperties.filter(p => p.status === 'registered').length;
    }

    const totalUsersElement = document.getElementById('totalUsers');
    if (totalUsersElement) {
        totalUsersElement.textContent = users.length;
    }
}

function renderPendingPropertiesTable(properties) {
    const container = document.getElementById('pendingPropertiesTable');
    if (!container) return;

    if (properties.length === 0) {
        container.innerHTML = `
            <div class="bg-blue-50 border-l-4 border-blue-400 p-4">
                <div class="flex">
                    <div class="flex-shrink-0">
                        <svg class="h-5 w-5 text-blue-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h.01a1 1 0 100-2H10V9z" clip-rule="evenodd" />
                        </svg>
                    </div>
                    <div class="ml-3">
                        <p class="text-sm text-blue-700">No pending properties awaiting approval.</p>
                    </div>
                </div>
            </div>
        `;
        return;
    }

    const tableHTML = `
        <div class="bg-white shadow overflow-hidden sm:rounded-md">
            <ul class="divide-y divide-gray-200">
                ${properties.map(prop => `
                    <li class="px-4 py-4 sm:px-6 hover:bg-gray-50 transition duration-150 ease-in-out">
                        <div class="flex items-center justify-between">
                            <div class="flex items-center">
                                <div class="flex-shrink-0 h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                                    <svg class="h-6 w-6 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                    </svg>
                                </div>
                                <div class="ml-4">
                                    <div class="text-sm font-medium text-gray-900">
                                        ${prop.property_id}
                                    </div>
                                    <div class="text-sm text-gray-500">
                                        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                                            <svg class="-ml-0.5 mr-1.5 h-2 w-2 text-yellow-400" fill="currentColor" viewBox="0 0 8 8">
                                                <circle cx="4" cy="4" r="3" />
                                            </svg>
                                            Pending Review
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div class="flex space-x-2">
                                <button onclick="viewPropertyDetails('${prop.property_id}')" class="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-150 ease-in-out">
                                    <svg class="-ml-0.5 mr-1.5 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                    View Details
                                </button>
                                <button onclick="approveProperty('${prop.property_id}')" class="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition duration-150 ease-in-out">
                                    <svg class="-ml-0.5 mr-1.5 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                                    </svg>
                                    Approve
                                </button>
                            </div>
                        </div>
                    </li>
                `).join('')}
            </ul>
        </div>
    `;
    container.innerHTML = tableHTML;
}

function renderAllPropertiesTable(properties) {
    const container = document.getElementById('allPropertiesTable');
    if (!container) return;

    // Only show registered properties
    const registeredProperties = properties.filter(p => p.status === 'registered');

    if (registeredProperties.length === 0) {
        container.innerHTML = `
            <div class="bg-blue-50 border-l-4 border-blue-400 p-4">
                <div class="flex">
                    <div class="flex-shrink-0">
                        <svg class="h-5 w-5 text-blue-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h.01a1 1 0 100-2H10V9z" clip-rule="evenodd" />
                        </svg>
                    </div>
                    <div class="ml-3">
                        <p class="text-sm text-blue-700">No registered properties found.</p>
                    </div>
                </div>
            </div>
        `;
        return;
    }

    const tableHTML = `
        <div class="bg-white shadow overflow-hidden sm:rounded-md">
            <ul class="divide-y divide-gray-200">
                ${registeredProperties.map(prop => `
                    <li class="px-4 py-4 sm:px-6 hover:bg-gray-50 transition duration-150 ease-in-out">
                        <div class="flex items-center justify-between">
                            <div class="flex items-center">
                                <div class="flex-shrink-0 h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                                    <svg class="h-6 w-6 text-green-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5m-1-6l4-4-4-4m6 4h8" />
                                    </svg>
                                </div>
                                <div class="ml-4">
                                    <div class="text-sm font-medium text-gray-900">
                                        ${prop.property_id}
                                    </div>
                                    <div class="mt-1">
                                        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                            <svg class="-ml-0.5 mr-1.5 h-2 w-2 text-green-400" fill="currentColor" viewBox="0 0 8 8">
                                                <circle cx="4" cy="4" r="3" />
                                            </svg>
                                            Registered
                                        </span>
                                        <span class="ml-2 text-xs text-gray-500">
                                            ${prop.size} sqft • ${prop.type}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div class="flex space-x-2">
                                <button onclick="viewPropertyDetails('${prop.property_id}')" class="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-150 ease-in-out">
                                    <svg class="-ml-0.5 mr-1.5 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                    View Details
                                </button>
                                <button onclick="deleteProperty('${prop.property_id}', '${prop.status}', '${prop.address}')" class="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md text-red-700 bg-red-100 hover:bg-red-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition duration-150 ease-in-out">
                                    <svg class="-ml-0.5 mr-1.5 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                    Delete
                                </button>
                            </div>
                        </div>
                    </li>
                `).join('')}
            </ul>
        </div>
    `;
    container.innerHTML = tableHTML;
}

function renderUsersTable(users) {
    const container = document.getElementById('usersTable');
    if (!container) return;

    if (users.length === 0) {
        container.innerHTML = '<p class="text-gray-500">No users found.</p>';
        return;
    }

    const tableHTML = `
        <table class="min-w-full bg-white border border-gray-300">
            <thead>
                <tr class="bg-gray-50">
                    <th class="px-4 py-2 text-left">Name</th>
                    <th class="px-4 py-2 text-left">Email</th>
                    <th class="px-4 py-2 text-left">Role</th>
                    <th class="px-4 py-2 text-left">Phone</th>
                    <th class="px-4 py-2 text-left">Actions</th>
                </tr>
            </thead>
            <tbody>
                ${users.map(user => `
                    <tr class="border-t border-gray-200">
                        <td class="px-4 py-2">${user.first_name} ${user.last_name}</td>
                        <td class="px-4 py-2">${user.email}</td>
                        <td class="px-4 py-2">
                            <span class="px-2 py-1 rounded text-xs ${user.role === 'admin' ? 'bg-red-100 text-red-800' :
            user.role === 'commissioner' ? 'bg-blue-100 text-blue-800' :
                'bg-green-100 text-green-800'
        }">${user.role}</span>
                        </td>
                        <td class="px-4 py-2">${user.phone || '-'}</td>
                        <td class="px-4 py-2">
                            <button onclick="viewUserDetails(${user.id})" class="text-blue-600 hover:underline">View</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    container.innerHTML = tableHTML;
}

function setupEventListeners() {
    // Tab navigation
    const tabButtons = document.querySelectorAll('[data-tab]');
    tabButtons.forEach(btn => {
        btn.addEventListener('click', function () {
            const tabName = this.getAttribute('data-tab');
            showTab(tabName);
        });
    });

    // Refresh buttons
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadDashboardData);
    }
    const refreshTransfersBtn = document.getElementById('refreshTransfersBtn');
    if (refreshTransfersBtn) {
        refreshTransfersBtn.addEventListener('click', renderTransfersTable);
    }
}

function showTab(tabName) {
    // Hide all tabs
    const tabs = document.querySelectorAll('.tab-content');
    tabs.forEach(tab => tab.style.display = 'none');

    // Remove active class and green style from all buttons
    const buttons = document.querySelectorAll('[data-tab]');
    buttons.forEach(btn => {
        btn.classList.remove('active');
        btn.classList.remove('border-[#53d22c]', 'text-[#53d22c]');
        btn.classList.add('border-transparent', 'text-gray-500');
    });

    // Show selected tab
    const selectedTab = document.getElementById(tabName);
    if (selectedTab) {
        selectedTab.style.display = 'block';
    }

    // Add active and green style to selected button
    const selectedButton = document.querySelector(`[data-tab="${tabName}"]`);
    if (selectedButton) {
        selectedButton.classList.add('active');
        selectedButton.classList.add('border-[#53d22c]', 'text-[#53d22c]');
        selectedButton.classList.remove('border-transparent', 'text-gray-500');
    }

    // Load data for the selected tab
    if (tabName === 'pending') {
        loadDashboardData(); // Update pending approvals and stats
    }
    if (tabName === 'transfers') {
        renderTransfersTable();
    }
}

async function renderTransfersTable() {
    const container = document.getElementById('transfersTable');
    if (!container) return;
    container.innerHTML = '<p class="text-gray-500">Loading pending transfers...</p>';
    try {
        const result = await API.getPendingTransfers();
        if (!result.success || !result.transfers || result.transfers.length === 0) {
            container.innerHTML = '<p class="text-gray-500">No pending transfers found.</p>';
            return;
        }
        const transfers = result.transfers;
        const tableHTML = `
            <table class="min-w-full bg-white border border-gray-300">
                <thead>
                    <tr class="bg-gray-50">
                        <th class="px-4 py-2 text-left">Date</th>
                        <th class="px-4 py-2 text-left">Property ID</th>
                        <th class="px-4 py-2 text-left">From User</th>
                        <th class="px-4 py-2 text-left">To User</th>
                        <th class="px-4 py-2 text-left">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${transfers.map(t => `
                        <tr class="border-t border-gray-200">
                            <td class="px-4 py-2">${t.created_at ? new Date(t.created_at).toLocaleString() : ''}</td>
                            <td class="px-4 py-2">${t.property_id}</td>
                            <td class="px-4 py-2">${t.from_username || t.from_user_id}</td>
                            <td class="px-4 py-2">${t.to_username || t.to_user_id}</td>
                            <td class="px-4 py-2">
                                <button onclick="approveTransfer(${t.id})" class="text-green-600 hover:underline">Approve</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        container.innerHTML = tableHTML;
    } catch (error) {
        container.innerHTML = '<p class="text-red-500">Failed to load pending transfers.</p>';
    }
}

async function approveTransfer(transferId) {
    if (confirm('Are you sure you want to approve this transfer?')) {
        try {
            const result = await API.approveTransfer(transferId);
            if (result.success) {
                showToast('Transfer approved successfully');
                renderTransfersTable();
            } else {
                showToast(result.error || 'Failed to approve transfer', 'error');
            }
        } catch (error) {
            showToast('Error approving transfer', 'error');
        }
    }
}

// Property approval function
async function approveProperty(propertyId) {
    if (confirm('Are you sure you want to approve this property?')) {
        try {
            const result = await API.approveProperty(propertyId);
            if (result.success) {
                showToast('Property approved successfully');
                loadDashboardData();
            } else {
                showToast(result.error || 'Failed to approve property', 'error');
            }
        } catch (error) {
            showToast('Error approving property', 'error');
        }
    }
}

// Show/hide loading overlay
function showLoading(show) {
    const loadingOverlay = document.getElementById('loadingOverlay');
    if (!loadingOverlay) {
        // Create loading overlay if it doesn't exist
        const overlay = document.createElement('div');
        overlay.id = 'loadingOverlay';
        overlay.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 hidden';
        overlay.innerHTML = `
            <div class="bg-white p-6 rounded-lg shadow-xl flex flex-col items-center">
                <div class="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-green-500 mb-4"></div>
                <p class="text-gray-700">Loading...</p>
            </div>
        `;
        document.body.appendChild(overlay);
    }

    // Toggle visibility
    if (show) {
        document.getElementById('loadingOverlay').classList.remove('hidden');
    } else {
        document.getElementById('loadingOverlay').classList.add('hidden');
    }
}

// View property details
async function viewPropertyDetails(propertyId) {
    try {
        showLoading(true);
        const [propertyResult, historyResult, usersResult] = await Promise.all([
            API.getPropertyById(propertyId),
            API.getOwnershipHistory(propertyId),
            API.getAllUsers()
        ]);

        if (propertyResult.success) {
            const property = propertyResult.property;
            const history = historyResult.success ? historyResult.history : [];
            const users = usersResult.success ? usersResult.users : [];

            // Find owner details from users list if available
            if (property.owner_id) {
                const owner = users.find(u => u.id === property.owner_id);
                if (owner) {
                    property.owner_name = `${owner.first_name || ''} ${owner.last_name || ''}`.trim() || owner.username;
                    property.owner_email = owner.email;
                    property.owner_phone = owner.phone || '';
                    property.owner_address = owner.address || '';
                    property.owner_id_number = owner.id_number || '';
                }
            }

            // Ensure documents are properly parsed if they exist
            if (property.documents && typeof property.documents === 'string') {
                try {
                    property.documents = JSON.parse(property.documents);
                } catch (e) {
                    console.error('Error parsing documents:', e);
                    property.documents = null;
                }
            }

            showPropertyModal(property, history);
        } else {
            showToast('Failed to load property details', 'error');
        }
    } catch (error) {
        console.error('Error in viewPropertyDetails:', error);
        showToast('Error loading property details', 'error');
    } finally {
        showLoading(false);
    }
}

// View user details
async function viewUserDetails(userId) {
    try {
        const result = await API.getUserById(userId);
        if (result) {
            showUserModal(result);
        } else {
            showToast('Failed to load user details', 'error');
        }
    } catch (error) {
        showToast('Error loading user details', 'error');
    }
}

// Modal functions
function showPropertyModal(property, history) {
    // Parse owner details if available
    let ownerDetails = null;
    try {
        ownerDetails = property.owner_details ? JSON.parse(property.owner_details) : null;
    } catch (e) {
        console.warn('Could not parse owner_details:', e);
    }

    // Parse documents if available
    let documents = property.documents;

    // If documents is a string, try to parse it as JSON
    if (typeof documents === 'string') {
        try {
            documents = JSON.parse(documents);
        } catch (e) {
            console.warn('Could not parse documents:', e);
            documents = null;
        }
    }

    const modalContent = `
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div class="bg-white rounded-xl shadow-2xl w-full max-w-4xl my-8 flex flex-col max-h-[90vh]">
                <!-- Header -->
                <div class="flex justify-between items-center p-6 border-b border-gray-200 sticky top-0 bg-white z-10">
                    <div>
                        <h2 class="text-xl font-bold text-gray-900 flex items-center">
                            <svg class="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5m-1-6l4-4-4-4m6 4h8"></path>
                            </svg>
                            Property Details
                        </h2>
                        <p class="text-xs text-gray-500 mt-1">ID: ${property.property_id}</p>
                    </div>
                    <button onclick="closeModal()" class="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-full hover:bg-gray-100">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                
                <!-- Content -->
                <div class="flex-1 overflow-y-auto p-6">
                    <!-- Property Information Section -->
                    <div class="mb-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">PROPERTY INFORMATION</h3>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <!-- Left Column - Basic Details -->
                            <div class="space-y-4">
                                <div>
                                    <p class="text-xs text-gray-500">Property ID</p>
                                    <p class="text-sm font-medium text-gray-900">${property.property_id || '-'}</p>
                                </div>
                                <div>
                                    <p class="text-xs text-gray-500">Address</p>
                                    <p class="text-sm font-medium text-gray-900">${property.address || 'Not specified'}</p>
                                </div>
                                <div class="grid grid-cols-2 gap-4">
                                    <div>
                                        <p class="text-xs text-gray-500">Size</p>
                                        <p class="text-sm font-medium text-gray-900">${property.size || 'Not specified'}</p>
                                    </div>
                                    <div>
                                        <p class="text-xs text-gray-500">Type</p>
                                        <p class="text-sm font-medium text-gray-900">${property.type || 'Not specified'}</p>
                                    </div>
                                </div>
                                <div>
                                    <p class="text-xs text-gray-500">Status</p>
                                    <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${property.status === 'registered'
            ? 'bg-green-100 text-green-800'
            : property.status === 'pending_verification'
                ? 'bg-yellow-100 text-yellow-800'
                : 'bg-red-100 text-red-800'
        }">
                                        ${property.status ? property.status.replace('_', ' ').toUpperCase() : 'UNKNOWN'}
                                    </span>
                                </div>
                                <div>
                                    <p class="text-xs text-gray-500">Registration Date</p>
                                    <p class="text-sm font-medium text-gray-900">${property.created_at ? new Date(property.created_at).toLocaleDateString() : 'Not available'}</p>
                                </div>
                                ${property.description ? `
                                <div>
                                    <p class="text-xs text-gray-500">Description</p>
                                    <p class="text-sm font-medium text-gray-900">${property.description}</p>
                                </div>
                                ` : ''}
                            </div>
                            
                            <!-- Right Column - Map -->
                            <div>
                                <h4 class="text-sm font-medium text-gray-500 mb-2">LOCATION & BOUNDARY</h4>
                                <div id="propertyMap" class="h-64 w-full rounded-lg border border-gray-200"></div>
                                <div class="mt-2 text-xs text-gray-500">
                                    <div class="flex items-center space-x-4">
                                        <div class="flex items-center">
                                            <div class="w-3 h-0.5 bg-green-500" style="border: 2px dashed #22c55e;"></div>
                                            <span class="ml-1">Property Boundary</span>
                                        </div>
                                        <div class="flex items-center">
                                            <div class="w-3 h-3 bg-green-500 rounded-full"></div>
                                            <span class="ml-1">Property Marker</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Owner Information Section -->
                    <div class="mb-6 pt-6 border-t border-gray-200">
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="text-base font-semibold text-gray-900 flex items-center">
                                <svg class="w-5 h-5 text-gray-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
                                </svg>
                                OWNER INFORMATION
                            </h3>
                        </div>
                        
                        <div class="bg-gray-50 rounded-lg p-4">
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div class="space-y-1">
                                    <p class="text-xs font-medium text-gray-500">Owner Name</p>
                                    <p class="text-sm text-gray-900 font-medium">${property.owner_name || 'Not available'}</p>
                                </div>
                                <div class="space-y-1">
                                    <p class="text-xs font-medium text-gray-500">Email Address</p>
                                    <p class="text-sm text-gray-900 font-medium">${property.owner_email || 'Not available'}</p>
                                </div>
                                ${property.owner_phone ? `
                                <div class="space-y-1">
                                    <p class="text-xs font-medium text-gray-500">Phone Number</p>
                                    <p class="text-sm text-gray-900 font-medium">${property.owner_phone}</p>
                                </div>
                                ` : ''}
                                ${property.owner_address ? `
                                <div class="space-y-1">
                                    <p class="text-xs font-medium text-gray-500">Contact Address</p>
                                    <p class="text-sm text-gray-900 font-medium">${property.owner_address}</p>
                                </div>
                                ` : ''}
                                ${property.owner_id_number ? `
                                <div class="space-y-1">
                                    <p class="text-xs font-medium text-gray-500">ID Number</p>
                                    <p class="text-sm text-gray-900 font-medium">${property.owner_id_number}</p>
                                </div>
                                ` : ''}
                            </div>
                            
                            ${property.additional_notes ? `
                            <div class="mt-4 pt-4 border-t border-gray-100">
                                <p class="text-xs font-medium text-gray-500 mb-1">Additional Notes</p>
                                <p class="text-sm text-gray-700">${property.additional_notes}</p>
                            </div>
                            ` : ''}
                        </div>
                    </div>

                    <!-- Documents Section -->
                    ${documents && (documents.sitePlan || documents.indenture) ? `
                    <div class="mb-6 pt-4 border-t border-gray-200">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">UPLOADED DOCUMENTS</h3>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            ${documents.sitePlan ? `
                            <div class="border border-gray-200 rounded-lg p-4">
                                <div class="flex items-center justify-between">
                                    <div>
                                        <p class="text-xs text-gray-500">Site Plan</p>
                                        <p class="text-sm font-medium text-gray-900">${documents.sitePlan.originalName || 'Site Plan Document'}</p>
                                        ${documents.sitePlan.size ? `<p class="text-xs text-gray-400">${(documents.sitePlan.size / 1024 / 1024).toFixed(2)} MB</p>` : ''}
                                    </div>
                                    <button onclick="viewDocument('${documents.sitePlan.filename || documents.sitePlan}')" class="text-blue-600 hover:text-blue-800 text-sm font-medium px-3 py-1 border border-blue-200 rounded hover:bg-blue-50">
                                        View
                                    </button>
                                </div>
                            </div>
                            ` : ''}
                            ${documents.indenture ? `
                            <div class="border border-gray-200 rounded-lg p-4">
                                <div class="flex items-center justify-between">
                                    <div>
                                        <p class="text-xs text-gray-500">Indenture</p>
                                        <p class="text-sm font-medium text-gray-900">${documents.indenture.originalName || 'Indenture Document'}</p>
                                        ${documents.indenture.size ? `<p class="text-xs text-gray-400">${(documents.indenture.size / 1024 / 1024).toFixed(2)} MB</p>` : ''}
                                    </div>
                                    <button onclick="viewDocument('${documents.indenture.filename || documents.indenture}')" class="text-blue-600 hover:text-blue-800 text-sm font-medium px-3 py-1 border border-blue-200 rounded hover:bg-blue-50">
                                        View
                                    </button>
                                </div>
                            </div>
                            ` : ''}
                        </div>
                    </div>
                    ` : ''}
                </div>
            </div>
        </div>`;

    // Create modal element
    const modal = document.createElement('div');
    modal.id = 'propertyModal';
    modal.innerHTML = modalContent;
    document.body.appendChild(modal);

    // Add event listener for the close button
    modal.querySelector('button[onclick="closeModal()"]').addEventListener('click', closeModal);

    // Initialize Leaflet map after the modal is in the DOM
    setTimeout(() => {
        try {
            // Clear any existing map container to prevent reuse issues
            const mapContainer = document.getElementById('propertyMap');
            if (mapContainer) {
                mapContainer.innerHTML = '';
                mapContainer._leaflet_id = null;
            }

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

            const map = L.map('propertyMap').setView(defaultCoords, defaultZoom);

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                maxZoom: 19
            }).addTo(map);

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
                        }).addTo(map).bindPopup(`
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
                            }).addTo(map);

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
                            map.fitBounds(polygon.getBounds(), { padding: [30, 30] });
                        }
                    });
                    hasMapData = true;
                }
            }

            // Fallback: Try to geocode the address if no map data is available
            if (!hasMapData && property.address) {
                fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(property.address)}`)
                    .then(response => response.json())
                    .then(data => {
                        if (data && data.length > 0) {
                            const { lat, lon } = data[0];
                            map.setView([lat, lon], 15);

                            // Add a marker for the geocoded address
                            L.marker([lat, lon], {
                                icon: new L.Icon({
                                    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
                                    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
                                    iconSize: [25, 41],
                                    iconAnchor: [12, 41],
                                    popupAnchor: [1, -34],
                                    shadowSize: [41, 41]
                                })
                            }).addTo(map).bindPopup(`
                                <div class="text-center">
                                    <b>${property.address}</b><br>
                                    <span class="text-sm text-gray-600">Geocoded Location</span><br>
                                    <span class="text-xs text-red-600">No boundary data available</span>
                                </div>
                            `).openPopup();
                        }
                    })
                    .catch(error => {
                        console.warn('Geocoding failed:', error);
                    });
            }

            // Handle window resize
            const resizeObserver = new ResizeObserver(() => {
                map.invalidateSize();
            });
            resizeObserver.observe(document.getElementById('propertyMap'));

            // Cleanup on modal close
            modal.addEventListener('modal-closed', () => {
                map.remove();
                resizeObserver.disconnect();
            });
        } catch (error) {
            console.error('Error initializing map:', error);
            const mapContainer = document.getElementById('propertyMap');
            if (mapContainer) {
                mapContainer.innerHTML = `
                    <div class="h-full flex items-center justify-center bg-red-50 text-red-600 p-4 text-center">
                        <div>
                            <svg class="mx-auto h-8 w-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <p class="mt-2 text-sm font-medium">Failed to load map</p>
                            <p class="text-xs mt-1">${error.message}</p>
                        </div>
                    </div>
                `;
            }
        }
    }, 100);

    // Add click outside handler
    modal.addEventListener('click', handleOutsideClick);

    return modal;
}

function showUserModal(user) {
    const modalContent = `
        <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div class="bg-white rounded-lg p-6 max-w-md w-full mx-4">
                <div class="flex justify-between items-center mb-4">
                    <h2 class="text-xl font-bold">User Details</h2>
                    <button onclick="closeModal()" class="text-gray-500 hover:text-gray-700">&times;</button>
                </div>
                <div class="space-y-4">
                    <div>
                        <h3 class="font-bold text-lg">${user.first_name} ${user.last_name}</h3>
                        <p><strong>Email:</strong> ${user.email}</p>
                        <p><strong>Username:</strong> ${user.username}</p>
                        <p><strong>Role:</strong> <span class="px-2 py-1 rounded text-xs ${user.role === 'admin' ? 'bg-red-100 text-red-800' :
            user.role === 'commissioner' ? 'bg-blue-100 text-blue-800' :
                'bg-green-100 text-green-800'
        }">${user.role}</span></p>
                        <p><strong>Phone:</strong> ${user.phone || 'Not provided'}</p>
                        <p><strong>Address:</strong> ${user.address || 'Not provided'}</p>
                        <p><strong>Joined:</strong> ${new Date(user.created_at).toLocaleDateString()}</p>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalContent);
}

function closeModal() {
    const modal = document.getElementById('propertyModal');
    if (modal) {
        // Clean up map container before closing modal
        const mapContainer = document.getElementById('propertyMap');
        if (mapContainer) {
            mapContainer.innerHTML = '';
            mapContainer._leaflet_id = null;
        }

        // Dispatch event for cleanup
        modal.dispatchEvent(new Event('modal-closed'));
        // Remove the modal with fade out animation
        modal.style.opacity = '0';
        modal.style.transition = 'opacity 150ms';
        setTimeout(() => {
            modal.remove();
        }, 150);
    }
}

// Close modal when clicking outside content
function handleOutsideClick(event) {
    const modal = document.getElementById('propertyModal');
    if (modal && event.target === modal) {
        closeModal();
    }
}

// Close with Escape key
function handleKeyDown(event) {
    if (event.key === 'Escape') {
        closeModal();
    }
}

// Document viewing function
function viewDocument(filename) {
    if (!filename) {
        showToast('Document not found', 'error');
        return;
    }

    // Open document in new tab
    const documentUrl = `/api/documents/${filename}`;
    window.open(documentUrl, '_blank');
}

// Property approval function
async function approveProperty(propertyId) {
    if (!confirm('Are you sure you want to approve this property?')) {
        return;
    }

    try {
        const response = await fetch(`/api/properties/${propertyId}/approve`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });

        const result = await response.json();

        if (result.success) {
            showToast('Property approved successfully', 'success');
            closeModal();
            // Refresh the properties list
            loadDashboardData();
        } else {
            throw new Error(result.error || 'Failed to approve property');
        }
    } catch (error) {
        console.error('Error approving property:', error);
        showToast('Failed to approve property: ' + error.message, 'error');
    }
}

// Property rejection function
async function rejectProperty(propertyId) {
    const reason = prompt('Please provide a reason for rejection (optional):');
    if (reason === null) return; // User cancelled

    if (!confirm('Are you sure you want to reject this property?')) {
        return;
    }

    try {
        const response = await fetch(`/api/properties/${propertyId}/reject`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ reason: reason || 'No reason provided' })
        });

        const result = await response.json();

        if (result.success) {
            showToast('Property rejected successfully', 'success');
            closeModal();
            // Refresh the properties list
            loadDashboardData();
        } else {
            throw new Error(result.error || 'Failed to reject property');
        }
    } catch (error) {
        console.error('Error rejecting property:', error);
        showToast('Failed to reject property: ' + error.message, 'error');
    }
}

// Add global event listeners when the script loads
document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('keydown', handleKeyDown);
});

// Function to delete property (for commissioners)
async function deleteProperty(propertyId, status, address) {
    if (!confirm(`Are you sure you want to delete this property (${propertyId})? This action cannot be undone.`)) {
        return;
    }

    try {
        // If property is registered, we need to unregister it on blockchain first
        if (status === 'registered') {
            showToast('Finding property on blockchain...', 'info');

            // Get land ID from blockchain using address
            const landId = await window.Blockchain.getLandIdByLocation(address);

            if (!landId) {
                showToast('Property not found on blockchain. Deleting from database only...', 'warning');
            } else {
                showToast('Unregistering from blockchain...', 'info');

                // Call blockchain to unregister
                const result = await window.Blockchain.unregisterLand(landId);

                if (!result.success) {
                    showToast('Blockchain unregister failed: ' + result.error, 'error');
                    return;
                }

                showToast('Unregistered from blockchain!', 'success');
            }
        }

        // Delete from database
        showToast('Deleting from database...', 'info');
        const response = await fetch(`/api/properties/${propertyId}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        const data = await response.json();

        if (data.success) {
            showToast('Property deleted successfully!', 'success');
            // Reload dashboard
            await loadDashboardData();
        } else {
            showToast('Failed to delete property: ' + data.error, 'error');
        }
    } catch (error) {
        console.error('Error deleting property:', error);
        showToast('Error deleting property: ' + error.message, 'error');
    }
}