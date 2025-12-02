// API interaction layer
const API = {
  async getCurrentUser() {
    const response = await fetch('/api/users/me', { credentials: 'include' });
    if (response.status === 401) return null;
    const data = await response.json();
    return data.success ? data.user : null;
  },
  async getUserById(id) {
    try {
      const response = await fetch(`/api/users/${id}`, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      if (!response.ok) {
        const error = await response.text();
        console.error('Error getting user:', response.status, error);
        return null;
      }
      const data = await response.json();
      return data.success ? data.user : null;
    } catch (error) {
      console.error('Error in getUserById:', error);
      return null;
    }
  },
  async getUserByUsername(username) {
    const response = await fetch(`/api/users/username/${username}`, { credentials: 'include' });
    return response.json();
  },
  async getAllUsers() {
    try {
      const response = await fetch('/api/users', {
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });
      if (!response.ok) {
        const error = await response.text();
        console.error('Error getting users:', response.status, error);
        return { success: false, error: `Server error: ${response.status}` };
      }
      return await response.json();
    } catch (error) {
      console.error('Error in getAllUsers:', error);
      return { success: false, error: error.message };
    }
  },
  async updateUserProfile(profile) {
    const response = await fetch('/api/users/me', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(profile)
    });
    return response.json();
  },
  async updateUserByAdmin(id, profile) {
    try {
      const response = await fetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(profile)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error updating user:', response.status, errorText);
        return {
          success: false,
          error: `Server error: ${response.status}`,
          details: errorText
        };
      }

      return await response.json();
    } catch (error) {
      console.error('Error in updateUserByAdmin:', error);
      return { success: false, error: error.message };
    }
  },
  async deleteUser(id) {
    try {
      console.log('Attempting to delete user with ID:', id);
      const url = `/api/users/${id}`;
      console.log('Request URL:', url);

      const response = await fetch(url, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });

      console.log('Delete user response status:', response.status);
      const responseText = await response.text();
      console.log('Raw response text:', responseText);

      if (!response.ok) {
        console.error('Error deleting user:', {
          status: response.status,
          statusText: response.statusText,
          response: responseText
        });

        let errorMessage = `Server error: ${response.status} ${response.statusText}`;
        try {
          const errorData = JSON.parse(responseText);
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch (e) {
          // If not JSON, use the raw text
          if (responseText) {
            errorMessage = responseText;
          }
        }

        return { success: false, error: errorMessage };
      }

      try {
        return JSON.parse(responseText);
      } catch (e) {
        console.log('Non-JSON response received, treating as success');
        return {
          success: true,
          message: responseText || 'User deleted successfully'
        };
      }
    } catch (error) {
      console.error('Error in deleteUser:', error);
      return { success: false, error: error.message };
    }
  },
  async changeUserRole(id, role) {
    try {
      const response = await fetch(`/api/users/${id}/role`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ role })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error changing user role:', response.status, errorText);
        return { success: false, error: `Server error: ${response.status}` };
      }

      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        return await response.json();
      } else {
        const text = await response.text();
        console.log('Non-JSON response received:', text);
        return { success: true, message: 'Role updated successfully' };
      }
    } catch (error) {
      console.error('Error in changeUserRole:', error);
      return { success: false, error: error.message };
    }
  },
  async getProperties(status) {
    let url = '/api/properties';
    if (status) url += `?status=${encodeURIComponent(status)}`;
    try {
      const response = await fetch(url, { credentials: 'include' });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    } catch (e) {
      console.error('Failed to fetch properties:', e);
      return { success: false, error: e.message };
    }
  },
  async getPropertyById(id) {
    const response = await fetch(`/api/properties/${id}`, { credentials: 'include' });
    return response.json();
  },
  async getUserProperties(userId) {
    const response = await fetch(`/api/properties/my`, { credentials: 'include' });
    return response.json();
  },
  async getMyProperties() {
    const response = await fetch('/api/properties/my', { credentials: 'include' });
    return response.json();
  },
  async getUserTransfers() {
    const response = await fetch('/api/transfers/my', { credentials: 'include' });
    return response.json();
  },
  async registerProperty(property) {
    const response = await fetch('/api/properties', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(property)
    });
    return response.json();
  },
  async updateProperty(id, property) {
    const response = await fetch(`/api/properties/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(property)
    });
    return response.json();
  },
  async deleteProperty(id) {
    const response = await fetch(`/api/properties/${id}`, {
      method: 'DELETE',
      credentials: 'include'
    });
    return response.json();
  },
  async approveProperty(id) {
    const response = await fetch(`/api/properties/${id}/approve`, {
      method: 'POST',
      credentials: 'include'
    });
    return response.json();
  },
  async transferProperty(id, toUserId) {
    const response = await fetch(`/api/properties/${id}/transfer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ toUserId })
    });
    return response.json();
  },
  async getOwnershipHistory(propertyId) {
    const response = await fetch(`/api/properties/${propertyId}/history`, { credentials: 'include' });
    return response.json();
  },
  async getAllOwnershipHistory() {
    const response = await fetch('/api/properties/ownership_history', { credentials: 'include' });
    const text = await response.text();
    console.log('API.getAllOwnershipHistory raw response:', text);
    try {
      return JSON.parse(text);
    } catch (e) {
      console.error('Failed to parse JSON in getAllOwnershipHistory:', e);
      return { success: false, error: 'Invalid JSON', raw: text };
    }
  },
  async getAllTransfers() {
    const response = await fetch('/api/transfers', { credentials: 'include' });
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch (e) {
      console.error('Failed to parse JSON in getAllTransfers:', e);
      return { success: false, error: 'Invalid JSON', raw: text };
    }
  },
  async getPendingProperties() {
    const response = await fetch('/api/properties/pending', { credentials: 'include' });
    const text = await response.text();
    console.log('API.getPendingProperties raw response:', text);
    try {
      return JSON.parse(text);
    } catch (e) {
      console.error('Failed to parse JSON in getPendingProperties:', e);
      return { success: false, error: 'Invalid JSON', raw: text };
    }
  },
  async getCertificate(propertyId) {
    const response = await fetch(`/api/certificates/${propertyId}`, { credentials: 'include' });
    return response.json();
  },
  async generateCertificate(propertyId) {
    const response = await fetch(`/api/certificates/${propertyId}/generate`, {
      method: 'POST',
      credentials: 'include'
    });
    return response.json();
  },
  async verifyCertificate(data) {
    const response = await fetch('/api/certificates/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(data)
    });
    return response.json();
  },
  async changePassword(oldPassword, newPassword) {
    const response = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ oldPassword, newPassword })
    });
    return response.json();
  },
  async forgotPassword(email) {
    const response = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email })
    });
    return response.json();
  },
  async resetPassword(token, newPassword) {
    const response = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ token, newPassword })
    });
    return response.json();
  },
  async getAuditLog() {
    const response = await fetch('/api/audit', { credentials: 'include' });
    return response.json();
  },
  async getSystemInfo() {
    const response = await fetch('/api/info', { credentials: 'include' });
    return response.json();
  },
  async logout() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  },
  async createTransfer(property_id, to_user_id) {
    try {
      const response = await fetch('/api/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ property_id, to_user_id })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to create transfer request');
      }
      return data;
    } catch (error) {
      console.error('Error creating transfer:', error);
      return { success: false, error: error.message };
    }
  },

  async createBlockchainTransfer(property_id, to_user_id, tx_hash) {
    try {
      const response = await fetch('/api/transfers/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          property_id,
          to_user_id,
          tx_hash
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to process blockchain transfer');
      }
      return data;
    } catch (error) {
      console.error('Error processing blockchain transfer:', error);
      return { success: false, error: error.message };
    }
  },
  async getPendingTransfers() {
    const response = await fetch('/api/transfers/pending', { credentials: 'include' });
    return response.json();
  },
  async approveTransfer(transferId) {
    const response = await fetch(`/api/transfers/${transferId}/approve`, {
      method: 'PATCH',
      credentials: 'include'
    });
    return response.json();
  },
  async getUserByEmail(email) {
    const response = await fetch(`/api/users/email/${encodeURIComponent(email)}`, { credentials: 'include' });
    return response.json();
  }
};

// Notification utility
function notify(msg, type = 'info') {
  const n = document.getElementById('notifications');
  if (!n) return;
  n.textContent = msg;
  n.style.background = type === 'error' ? '#fee2e2' : 'var(--glass-bg)';
  n.style.color = type === 'error' ? '#dc2626' : 'var(--text-primary)';
  n.style.display = 'block';
  setTimeout(() => n.style.display = 'none', 5000);
}

// Authentication functions
async function login(e) {
  e.preventDefault();
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const alertDiv = document.getElementById('loginAlert');
  if (alertDiv) alertDiv.classList.add('hidden');

  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (data.success) {
      // Store user info in sessionStorage for frontend use
      sessionStorage.setItem('landchainUser', JSON.stringify(data.user));
      if (alertDiv) alertDiv.classList.add('hidden');
      // Redirect based on role
      switch (data.user.role) {
        case 'admin':
          window.location.href = 'admin-dashboard.html';
          break;
        case 'commissioner':
          window.location.href = 'commissioner-dashboard.html';
          break;
        case 'user':
        default:
          window.location.href = 'user-dashboard.html';
          break;
      }
    } else {
      if (alertDiv) {
        alertDiv.textContent = data.error || 'Login failed';
        alertDiv.classList.remove('hidden');
        alertDiv.classList.add('bg-red-100', 'text-red-700', 'rounded', 'py-2', 'px-4');
      }
    }
  } catch (error) {
    if (alertDiv) {
      alertDiv.textContent = 'Network error. Please try again.';
      alertDiv.classList.remove('hidden');
      alertDiv.classList.add('bg-red-100', 'text-red-700', 'rounded', 'py-2', 'px-4');
    }
  }
}

// Hide alert when user starts typing
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('input', () => {
    const alertDiv = document.getElementById('loginAlert');
    if (alertDiv) alertDiv.classList.add('hidden');
  });
}

async function register(e) {
  e.preventDefault();
  const form = e.target;
  const fullname = form.fullname.value.trim();
  const email = form.email.value.trim();
  const password = form.password.value;

  // Basic validation
  if (!fullname || !email || !password) {
    notify('Please fill in all required fields', 'error');
    return;
  }

  // Email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    notify('Please enter a valid email address', 'error');
    return;
  }

  // Password validation (minimum 6 characters)
  if (password.length < 6) {
    notify('Password must be at least 6 characters long', 'error');
    return;
  }

  const userData = {
    fullname,
    email,
    password
  };

  try {
    showLoader(true);
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(userData)
    });

    const data = await response.json();

    if (data.success) {
      notify('Registration successful! Please login.', 'success');
      // Redirect to login after a short delay
      setTimeout(() => {
        window.location.href = 'login.html';
      }, 1500);
    } else {
      notify(data.error || 'Registration failed. Please try again.', 'error');
    }
  } catch (error) {
    console.error('Registration error:', error);
    notify('Network error. Please check your connection and try again.', 'error');
  } finally {
    showLoader(false);
  }
}

async function logout() {
  try {
    await API.logout();
    sessionStorage.removeItem('landchainUser');
    window.location.href = 'login.html';
  } catch (error) {
    console.error('Logout error:', error);
    sessionStorage.removeItem('landchainUser');
    window.location.href = 'login.html';
  }
}

// Property registration
async function registerProperty(e) {
  e.preventDefault();
  const formData = new FormData(e.target);
  const propertyData = {
    address: formData.get('address'),
    size: formData.get('size'),
    type: formData.get('type')
  };

  try {
    const result = await API.registerProperty(propertyData);
    if (result.success) {
      notify('Property registered successfully! Pending commissioner approval.');
      e.target.reset();
      await loadUserProperties();
    } else {
      notify(result.error || 'Property registration failed', 'error');
    }
  } catch (error) {
    notify('Network error. Please try again.', 'error');
  }
}

// Property rendering
async function renderProperties() {
  try {
    const result = await API.getProperties();
    const container = document.getElementById('propertiesContainer');
    if (!container) return;

    if (result.success && result.properties.length > 0) {
      container.innerHTML = result.properties.map(prop => `
        <div class="property-card bg-white p-4 rounded-lg border border-[#dee4dc]">
          <h3 class="font-bold text-lg">${prop.address}</h3>
          <p><strong>Size:</strong> ${prop.size}</p>
          <p><strong>Type:</strong> ${prop.type}</p>
          <p><strong>Status:</strong> 
            <span class="font-medium ${prop.status === 'registered' ? 'text-green-600' : 'text-yellow-600'}">
              ${prop.status}
            </span>
          </p>
          <p><strong>Property ID:</strong> ${prop.property_id}</p>
        </div>
      `).join('');
    } else {
      container.innerHTML = '<p class="text-gray-500">No properties found.</p>';
    }
  } catch (error) {
    console.error('Error loading properties:', error);
  }
}

// Title verification
async function verifyTitle(e) {
  e.preventDefault();
  const propertyId = document.getElementById('propertyId').value;

  try {
    const result = await API.getPropertyById(propertyId);
    if (result.success) {
      const property = result.property;
      const resultDiv = document.getElementById('verificationResult');
      resultDiv.innerHTML = `
        <div class="bg-green-50 border border-green-200 rounded-lg p-4">
          <h3 class="font-bold text-green-800">Property Verified</h3>
          <p><strong>Address:</strong> ${property.address}</p>
          <p><strong>Size:</strong> ${property.size}</p>
          <p><strong>Type:</strong> ${property.type}</p>
          <p><strong>Status:</strong> ${property.status}</p>
        </div>
      `;
    } else {
      notify('Property not found or verification failed', 'error');
    }
  } catch (error) {
    notify('Network error. Please try again.', 'error');
  }
}

// Status update
function updateStatus() {
  const user = JSON.parse(sessionStorage.getItem('landchainUser'));
  if (user) {
    const statusElement = document.getElementById('userStatus');
    if (statusElement) {
      statusElement.textContent = `Logged in as ${user.username} (${user.role})`;
    }
  }
}

// User dashboard
async function renderUserDashboard() {
  const user = JSON.parse(sessionStorage.getItem('landchainUser'));
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  try {
    const result = await API.getUserProperties(user.id);
    const container = document.getElementById('userProperties');
    if (!container) return;

    if (result.success && result.properties.length > 0) {
      container.innerHTML = result.properties.map(prop => `
        <div class="property-card bg-white p-4 rounded-lg border border-[#dee4dc] cursor-pointer hover:shadow">
          <h3 class="font-bold text-lg">${prop.address}</h3>
          <p><strong>Size:</strong> ${prop.size}</p>
          <p><strong>Status:</strong> 
            <span class="font-medium ${prop.status === 'registered' ? 'text-green-600' : 'text-yellow-600'}">
              ${prop.status}
            </span>
          </p>
          <p><strong>Property ID:</strong> ${prop.property_id}</p>
        </div>
      `).join('');
    } else {
      container.innerHTML = '<p class="text-gray-500">You have no registered properties.</p>';
    }
  } catch (error) {
    console.error('Error loading user properties:', error);
  }
}

// Toast notification
function showToast(msg, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `fixed top-4 right-4 p-4 rounded-lg text-white z-50 ${type === 'error' ? 'bg-red-500' : 'bg-green-500'
    }`;
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// Loader
function showLoader(show = true) {
  const loader = document.getElementById('loader');
  if (loader) {
    loader.style.display = show ? 'block' : 'none';
  }
}

// Check authentication and redirect
async function checkAuthOrRedirect() {
  const user = JSON.parse(sessionStorage.getItem('landchainUser'));
  if (!user) {
    // Try to get current user from session
    const currentUser = await API.getCurrentUser();
    if (currentUser) {
      sessionStorage.setItem('landchainUser', JSON.stringify(currentUser));
      return currentUser;
    } else {
      window.location.href = 'login.html';
      return null;
    }
  }
  return user;
}

// Initialize page
document.addEventListener('DOMContentLoaded', async () => {
  // Set up form handlers
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', login);
  }

  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    registerForm.addEventListener('submit', register);
  }

  const propertyForm = document.getElementById('propertyForm');
  if (propertyForm) {
    propertyForm.addEventListener('submit', registerProperty);
  }

  const verifyForm = document.getElementById('verifyForm');
  if (verifyForm) {
    verifyForm.addEventListener('submit', verifyTitle);
  }

  // Set up logout buttons
  const logoutButtons = document.querySelectorAll('[data-logout]');
  logoutButtons.forEach(btn => {
    btn.addEventListener('click', logout);
  });

  // Update status
  updateStatus();

  // Load page-specific content
  const path = window.location.pathname;
  if (path.includes('user-dashboard')) {
    await renderUserDashboard();
  } else if (path.includes('home') || path.endsWith('/')) {
    await renderProperties();
  }

  // Check authentication for protected pages
  if (path.includes('dashboard') || path.includes('admin') || path.includes('commissioner')) {
    await checkAuthOrRedirect();
  }

  // Add this at the end of the file to support reg.html
  if (path.includes('reg.html')) {
    // Check authentication
    const user = await checkAuthOrRedirect();
    if (!user) {
      window.location.href = 'login.html';
      return;
    }
    // Populate user info if present
    const userNameElement = document.getElementById('userName');
    if (userNameElement) {
      userNameElement.textContent = `${user.first_name || user.username} ${user.last_name || ''}`;
    }
    // Logout functionality
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', logout);
    }
    // Load user's properties
    if (typeof loadUserProperties === 'function') {
      await loadUserProperties();
    }
    // Form submission
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
      registerForm.addEventListener('submit', registerProperty);
    }
  }
});

// Add or update this function to fetch and render user's properties in reg.html
async function loadUserProperties() {
  try {
    const user = await checkAuthOrRedirect();
    if (!user) return;
    const result = await API.getMyProperties();
    if (!result.success) return;
    const properties = result.properties || [];
    const totalProperties = properties.length;
    const registeredProperties = properties.filter(p => p.status === 'registered').length;
    const pendingProperties = properties.filter(p => p.status === 'pending verification').length;
    // Update stats if elements exist
    const totalElement = document.getElementById('totalProperties');
    if (totalElement) totalElement.textContent = totalProperties;
    const registeredElement = document.getElementById('registeredProperties');
    if (registeredElement) registeredElement.textContent = registeredProperties;
    const pendingElement = document.getElementById('pendingProperties');
    if (pendingElement) pendingElement.textContent = pendingProperties;
    // Render property list
    const container = document.getElementById('myProperties');
    if (!container) return;
    if (properties.length === 0) {
      container.innerHTML = `
        <div class="text-center py-8 bg-gray-50 rounded-lg">
          <p class="text-gray-500 mb-4">You haven't registered any properties yet.</p>
          <p class="text-sm text-gray-400">Register your first property using the form above.</p>
        </div>
      `;
      return;
    }
    const propertiesHTML = properties.map(property => `
      <div class="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
        <div class="flex justify-between items-start mb-4">
          <div>
            <h3 class="text-lg font-semibold text-gray-800">${property.address}</h3>
            <p class="text-sm text-gray-600">Property ID: ${property.property_id}</p>
          </div>
          <span class="px-3 py-1 rounded-full text-xs font-medium ${property.status === 'registered' ? 'bg-green-100 text-green-800' :
        property.status === 'pending_verification' ? 'bg-yellow-100 text-yellow-800' :
          'bg-red-100 text-red-800'
      }">
            ${property.status.replace('_', ' ')}
          </span>
        </div>
        <div class="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span class="text-gray-600">Size:</span>
            <span class="font-medium">${property.size}</span>
          </div>
          <div>
            <span class="text-gray-600">Type:</span>
            <span class="font-medium">${property.type}</span>
          </div>
          <div>
            <span class="text-gray-600">Registered:</span>
            <span class="font-medium">${new Date(property.created_at).toLocaleDateString()}</span>
          </div>
        </div>
      </div>
    `).join('');
    container.innerHTML = propertiesHTML;
  } catch (error) {
    console.error('Error loading properties:', error);
    const container = document.getElementById('myProperties');
    if (container) container.innerHTML = '<div class="text-red-500">Failed to load properties.</div>';
  }
}

// Render blockchain transaction hash with explorer link
function renderBlockchainTxHash(txHash, options = {}) {
  if (!txHash) {
    return '<span class="text-gray-400 text-sm">No blockchain record</span>';
  }

  const explorerUrl = window.Blockchain ? window.Blockchain.getExplorerUrl(txHash) : null;
  const shortHash = window.Blockchain ? window.Blockchain.formatTxHash(txHash) : txHash;
  const networkName = window.Blockchain ? window.Blockchain.getNetworkName() : 'Unknown';

  const copyButton = `
    <button 
      onclick="navigator.clipboard.writeText('${txHash}').then(() => showToast('Transaction hash copied!', 'success'))" 
      class="ml-2 text-gray-500 hover:text-gray-700 focus:outline-none"
      title="Copy full hash"
    >
      <svg class="w-4 h-4 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
      </svg>
    </button>
  `;

  if (explorerUrl) {
    // Has explorer link (Sepolia or Mainnet)
    return `
      <div class="flex items-center space-x-2 text-sm">
        <span class="inline-flex items-center px-2 py-1 rounded-md bg-green-50 text-green-700 border border-green-200">
          <svg class="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path>
          </svg>
          Confirmed on ${networkName}
        </span>
        <a 
          href="${explorerUrl}" 
          target="_blank" 
          rel="noopener noreferrer"
          class="text-blue-600 hover:text-blue-800 hover:underline font-mono"
          title="View on blockchain explorer"
        >
          ${shortHash}
          <svg class="w-3 h-3 inline ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
          </svg>
        </a>
        ${copyButton}
      </div>
    `;
  } else {
    // Local network - just show hash
    return `
      <div class="flex items-center space-x-2 text-sm">
        <span class="inline-flex items-center px-2 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
          <svg class="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path>
          </svg>
          ${networkName}
        </span>
        <span class="font-mono text-gray-700" title="${txHash}">${shortHash}</span>
        ${copyButton}
      </div>
    `;
  }
}