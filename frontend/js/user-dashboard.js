document.addEventListener('DOMContentLoaded', async () => {
    // Check authentication
    const user = await checkAuthOrRedirect();
    if (!user) {
        window.location.href = 'login.html';
        return;
    }

    // Populate user info
    const userFullNameElement = document.getElementById('userFullName');
    if (userFullNameElement) {
        userFullNameElement.textContent = `${user.first_name || user.username} ${user.last_name || ''}`;
    }

    // Logout functionality
    const logoutBtn = document.getElementById('logoutBtnE');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }

    // Load dashboard data
    await loadDashboardData();
});

async function loadDashboardData() {
    try {
        const user = await checkAuthOrRedirect();
        if (!user) return;

        // Use getMyProperties for consistency
        const [propertiesResult, transfersResult] = await Promise.all([
            API.getMyProperties(),
            API.getUserTransfers()
        ]);

        const properties = propertiesResult.success ? propertiesResult.properties : [];
        const transfers = transfersResult.success ? transfersResult.transfers : [];

        // Calculate stats as in userProfile.html
        const totalProperties = properties.length;
        const registeredProperties = properties.filter(p => p.status === 'registered').length;
        const pendingProperties = properties.filter(p => p.status === 'pending verification').length;

        // Update stats
        const totalRecordsElement = document.getElementById('totalRecords');
        if (totalRecordsElement) {
            totalRecordsElement.textContent = totalProperties;
        }
        const pendingTransfersElement = document.getElementById('pendingTransfers');
        if (pendingTransfersElement) {
            pendingTransfersElement.textContent = transfers.filter(t => t.status === 'pending').length;
        }
        const completedTransfersElement = document.getElementById('completedTransfers');
        if (completedTransfersElement) {
            completedTransfersElement.textContent = transfers.filter(t => t.status === 'completed').length;
        }
        // Optionally, add registered/pending property stats if you add elements for them
        const registeredElement = document.getElementById('registeredProperties');
        if (registeredElement) {
            registeredElement.textContent = registeredProperties;
        }
        const pendingElement = document.getElementById('pendingProperties');
        if (pendingElement) {
            pendingElement.textContent = pendingProperties;
        }

        // Render properties
        renderUserProperties(properties);

        // Show all properties on map after a short delay to ensure map is loaded
        setTimeout(() => {
            if (properties.length > 0 && window.showAllPropertiesOnMap) {
                window.showAllPropertiesOnMap(properties);
            }
        }, 1000);

    } catch (error) {
        console.error('Failed to load dashboard data:', error);
        showToast('Failed to load dashboard data', 'error');
    }
}

function updateStats(properties, transfers) {
    const totalRecordsElement = document.getElementById('totalRecords');
    if (totalRecordsElement) {
        totalRecordsElement.textContent = properties.length;
    }

    const pendingTransfersElement = document.getElementById('pendingTransfers');
    if (pendingTransfersElement) {
        pendingTransfersElement.textContent = transfers.filter(t => t.status === 'pending').length;
    }

    const completedTransfersElement = document.getElementById('completedTransfers');
    if (completedTransfersElement) {
        completedTransfersElement.textContent = transfers.filter(t => t.status === 'completed').length;
    }
}

// Global variable to store the current map instance
let propertyMap = null;

// Function to open property details modal
async function openPropertyModal(property) {
    const modal = document.getElementById('propertyModal');
    if (!modal) return;

    // Populate property details
    document.getElementById('modal-property-id').textContent = property.property_id || '-';
    document.getElementById('modal-address').textContent = property.address || 'Not specified';
    document.getElementById('modal-size').textContent = property.size || 'Not specified';
    document.getElementById('modal-type').textContent = property.type || 'Not specified';

    // Handle property description
    const descriptionContainer = document.getElementById('modal-description-container');
    const descriptionElement = document.getElementById('modal-description');
    if (property.description && property.description.trim()) {
        descriptionElement.textContent = property.description;
        descriptionContainer.classList.remove('hidden');
    } else {
        descriptionContainer.classList.add('hidden');
    }

    // Format status with appropriate color
    const statusElement = document.getElementById('modal-status');
    statusElement.textContent = property.status || 'Not specified';
    statusElement.className = 'text-sm font-medium ' +
        (property.status === 'registered' ? 'text-green-600' : 'text-yellow-600');

    // Format date if available
    const dateRegistered = property.date_registered || property.created_at;
    document.getElementById('modal-date').textContent = dateRegistered ?
        new Date(dateRegistered).toLocaleDateString() : 'Not available';

    // Handle Blockchain Record
    const blockchainContainer = document.getElementById('modal-blockchain-container');
    const blockchainHashElement = document.getElementById('modal-blockchain-hash');

    if (property.blockchain_tx_hash) {
        blockchainHashElement.innerHTML = renderBlockchainTxHash(property.blockchain_tx_hash);
        blockchainContainer.classList.remove('hidden');
    } else {
        blockchainContainer.classList.add('hidden');
    }

    // Handle enhanced owner details from multi-step form
    let ownerDetails = null;
    try {
        ownerDetails = property.owner_details ? JSON.parse(property.owner_details) : null;
    } catch (e) {
        console.warn('Could not parse owner_details:', e);
    }

    // Populate enhanced owner information if available
    if (ownerDetails) {
        // Owner ID
        const ownerIdContainer = document.getElementById('modal-owner-id-container');
        const ownerIdElement = document.getElementById('modal-owner-id');
        if (ownerDetails.id) {
            ownerIdElement.textContent = ownerDetails.id;
            ownerIdContainer.classList.remove('hidden');
        } else {
            ownerIdContainer.classList.add('hidden');
        }

        // Owner Phone
        const ownerPhoneContainer = document.getElementById('modal-owner-phone-container');
        const ownerPhoneElement = document.getElementById('modal-owner-phone');
        if (ownerDetails.phone) {
            ownerPhoneElement.textContent = ownerDetails.phone;
            ownerPhoneContainer.classList.remove('hidden');
        } else {
            ownerPhoneContainer.classList.add('hidden');
        }

        // Acquisition Date
        const acquisitionDateContainer = document.getElementById('modal-acquisition-date-container');
        const acquisitionDateElement = document.getElementById('modal-acquisition-date');
        if (ownerDetails.acquisitionDate) {
            acquisitionDateElement.textContent = new Date(ownerDetails.acquisitionDate).toLocaleDateString();
            acquisitionDateContainer.classList.remove('hidden');
        } else {
            acquisitionDateContainer.classList.add('hidden');
        }

        // Acquisition Method
        const acquisitionMethodContainer = document.getElementById('modal-acquisition-method-container');
        const acquisitionMethodElement = document.getElementById('modal-acquisition-method');
        if (ownerDetails.acquisitionMethod) {
            acquisitionMethodElement.textContent = ownerDetails.acquisitionMethod;
            acquisitionMethodContainer.classList.remove('hidden');
        } else {
            acquisitionMethodContainer.classList.add('hidden');
        }
    } else {
        // Hide enhanced fields if no owner details available
        document.getElementById('modal-owner-id-container').classList.add('hidden');
        document.getElementById('modal-owner-phone-container').classList.add('hidden');
        document.getElementById('modal-acquisition-date-container').classList.add('hidden');
        document.getElementById('modal-acquisition-method-container').classList.add('hidden');
    }

    // Handle additional notes
    const notesContainer = document.getElementById('modal-notes-container');
    const notesElement = document.getElementById('modal-notes');
    if (property.additional_notes && property.additional_notes.trim()) {
        notesElement.textContent = property.additional_notes;
        notesContainer.classList.remove('hidden');
    } else {
        notesContainer.classList.add('hidden');
    }

    // Handle documents
    let documents = null;
    try {
        documents = property.documents ? JSON.parse(property.documents) : null;
    } catch (e) {
        console.warn('Could not parse documents:', e);
    }

    const documentsContainer = document.getElementById('modal-documents-container');
    const sitePlanContainer = document.getElementById('modal-site-plan-container');
    const indentureContainer = document.getElementById('modal-indenture-container');

    let hasDocuments = false;

    if (documents) {
        // Handle Site Plan
        if (documents.sitePlan) {
            const sitePlanName = document.getElementById('modal-site-plan-name');
            const sitePlanView = document.getElementById('modal-site-plan-view');

            sitePlanName.textContent = documents.sitePlan.originalName || documents.sitePlan.filename;
            sitePlanView.onclick = () => viewDocument(documents.sitePlan.filename);
            sitePlanContainer.classList.remove('hidden');
            hasDocuments = true;
        } else {
            sitePlanContainer.classList.add('hidden');
        }

        // Handle Indenture
        if (documents.indenture) {
            const indentureName = document.getElementById('modal-indenture-name');
            const indentureView = document.getElementById('modal-indenture-view');

            indentureName.textContent = documents.indenture.originalName || documents.indenture.filename;
            indentureView.onclick = () => viewDocument(documents.indenture.filename);
            indentureContainer.classList.remove('hidden');
            hasDocuments = true;
        } else {
            indentureContainer.classList.add('hidden');
        }
    } else {
        sitePlanContainer.classList.add('hidden');
        indentureContainer.classList.add('hidden');
    }

    // Show/hide documents section based on whether there are documents
    if (hasDocuments) {
        documentsContainer.classList.remove('hidden');
    } else {
        documentsContainer.classList.add('hidden');
    }

    // Set owner information
    try {
        // First try to get the latest user data from the server
        const userResponse = await API.getCurrentUser();
        const user = userResponse || JSON.parse(localStorage.getItem('user') || '{}');

        // If property has an owner_id and it's different from current user, fetch that user's data
        let ownerData = user;
        if (property.owner_id && property.owner_id !== user.id) {
            const ownerResponse = await API.getUserById(property.owner_id);
            if (ownerResponse) {
                ownerData = { ...ownerData, ...ownerResponse };
            }
        }

        // Format owner's full name
        const firstName = ownerData.first_name || ownerData.firstName || '';
        const lastName = ownerData.last_name || ownerData.lastName || '';
        const fullName = (firstName || lastName)
            ? `${firstName} ${lastName}`.trim()
            : (ownerData.username || 'Not available');

        // Update the DOM with owner information
        document.getElementById('modal-owner').textContent = fullName;
        document.getElementById('modal-contact').textContent = ownerData.email || 'Not available';
    } catch (error) {
        console.error('Error fetching owner information:', error);
        // Fallback to local storage if API call fails
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        const fullName = user.first_name && user.last_name
            ? `${user.first_name} ${user.last_name}`
            : (user.username || 'Not available');

        document.getElementById('modal-owner').textContent = fullName;
        document.getElementById('modal-contact').textContent = user.email || 'Not available';
    }

    // Show/hide certificate link based on status and approval
    const certificateLink = document.getElementById('certificate-link');
    const isRegistered = property.status === 'registered';
    const isApproved = property.approved_by_commissioner === true || property.status === 'registered';

    if (isRegistered && isApproved) {
        certificateLink.classList.remove('hidden');

        // Add click handler to show certificate modal
        certificateLink.onclick = (e) => {
            e.preventDefault();
            showCertificateModal(property);
            return false;
        };
    } else {
        certificateLink.classList.add('hidden');
    }

    // Initialize map
    setTimeout(() => {
        initPropertyMap(property);
    }, 100);

    // Show modal
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
}

// Function to initialize map in the modal with property boundaries
function initPropertyMap(property) {
    const mapElement = document.getElementById('modal-map');
    if (!mapElement) return;

    // Clear any existing map
    if (propertyMap) {
        propertyMap.remove();
        propertyMap = null;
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

    propertyMap = L.map('modal-map').setView(defaultCoords, defaultZoom);

    // Add tile layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors'
    }).addTo(propertyMap);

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
                }).addTo(propertyMap)
                    .bindPopup(`<b>${property.address}</b><br>Property Marker`);
            });
            hasMapData = true;
        }

        // Add property boundaries
        if (mapData.boundaries && mapData.boundaries.length > 0) {
            mapData.boundaries.forEach(boundary => {
                if (boundary.type === 'polygon' && boundary.coordinates) {
                    const latLngs = boundary.coordinates.map(coord => [coord.lat, coord.lng]);

                    const polygon = L.polygon(latLngs, {
                        color: '#53d22c',
                        fillColor: '#53d22c',
                        fillOpacity: 0.3,
                        weight: 3
                    }).addTo(propertyMap);

                    polygon.bindPopup(`
                        <div class="text-center">
                            <b>${property.address}</b><br>
                            <span class="text-sm text-gray-600">Property Boundary</span><br>
                            <span class="text-xs text-green-600">Size: ${property.size}</span><br>
                            <span class="text-xs text-blue-600">Type: ${property.type}</span>
                        </div>
                    `);

                    // Fit map to boundary
                    propertyMap.fitBounds(polygon.getBounds(), { padding: [20, 20] });
                }
            });
            hasMapData = true;
        }

        // If we have map data, center on it
        if (hasMapData && mapData.center) {
            propertyMap.setView([mapData.center.lat, mapData.center.lng], mapData.zoom || 16);
        }
    }

    // Fallback: Try to geocode the address if no map data is available
    if (!hasMapData && property.address) {
        fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(property.address)}`)
            .then(response => response.json())
            .then(data => {
                if (data && data.length > 0) {
                    const { lat, lon } = data[0];
                    propertyMap.setView([lat, lon], 15);

                    // Add a marker for the geocoded address
                    L.marker([lat, lon], {
                        icon: new L.Icon({
                            iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
                            shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
                            iconSize: [25, 41],
                            iconAnchor: [12, 41],
                            popupAnchor: [1, -34],
                            shadowSize: [41, 41]
                        })
                    }).addTo(propertyMap)
                        .bindPopup(`
                        <div class="text-center">
                            <b>${property.address}</b><br>
                            <span class="text-sm text-gray-600">Approximate Location</span><br>
                            <span class="text-xs text-yellow-600">No boundary data available</span>
                        </div>
                      `)
                        .openPopup();
                }
            })
            .catch(error => console.error('Error geocoding address:', error));
    }

    // Add a legend to the map
    const legend = L.control({ position: 'bottomright' });
    legend.onAdd = function (map) {
        const div = L.DomUtil.create('div', 'leaflet-control-legend');
        div.innerHTML = `
            <div class="bg-white p-2 rounded shadow-lg text-xs">
                <div class="font-semibold mb-1">Legend</div>
                <div class="flex items-center mb-1">
                    <div class="w-3 h-3 bg-green-500 opacity-30 border border-green-500 mr-2"></div>
                    <span>Property Boundary</span>
                </div>
                <div class="flex items-center">
                    <div class="w-3 h-3 bg-green-600 rounded-full mr-2"></div>
                    <span>Property Marker</span>
                </div>
            </div>
        `;
        return div;
    };
    legend.addTo(propertyMap);
}

// Close modal function
function closePropertyModal() {
    const modal = document.getElementById('propertyModal');
    if (!modal) return;

    // Clear map
    if (propertyMap) {
        propertyMap.remove();
        propertyMap = null;
    }

    // Hide modal
    modal.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
}

// Initialize modal event listeners
// Function to generate a random string for certificate ID and verification code
function generateRandomString(length = 8) {
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

// Function to format date
function formatDate(dateString) {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('en-US', options);
}

// Function to generate barcode
function generateBarcode(containerId, text) {
    try {
        // Clear previous barcode if any
        const container = document.getElementById(containerId);
        if (!container) return;

        // Create canvas for barcode
        const canvas = document.createElement('canvas');
        container.innerHTML = '';
        container.appendChild(canvas);

        // Generate barcode
        JsBarcode(canvas, text, {
            format: 'CODE128',
            width: 2,
            height: 60,
            displayValue: false,
            margin: 10
        });
    } catch (error) {
        console.error('Error generating barcode:', error);
    }
}

// Function to show certificate modal
async function showCertificateModal(property) {
    const modal = document.getElementById('certificateModal');
    if (!modal || !property) return;

    try {
        // Show loading state
        const ownerNameElement = document.getElementById('cert-owner-name');
        const ownerEmailElement = document.getElementById('cert-owner-email');
        ownerNameElement.textContent = 'Loading...';
        ownerEmailElement.textContent = 'Loading...';

        // Get the latest user data from the server
        const userResponse = await API.getCurrentUser();
        const user = userResponse || JSON.parse(localStorage.getItem('user') || '{}');

        // If we couldn't get user data, try to get it from the property if available
        let propertyOwner = user;
        if (property.owner_id) {
            const ownerResponse = await API.getUserById(property.owner_id);
            if (ownerResponse) {
                propertyOwner = { ...propertyOwner, ...ownerResponse };
            }
        }

        const currentDate = new Date();
        const validUntil = new Date();
        validUntil.setFullYear(currentDate.getFullYear() + 1);

        // Generate certificate ID and verification code
        const certificateId = `LC-${generateRandomString(4)}-${generateRandomString(4)}-${generateRandomString(4)}`;
        const verificationCode = `VC-${generateRandomString(6)}`;

        // Format dates to match the property modal's format
        const formattedCurrentDate = new Date().toLocaleDateString();
        const formattedValidUntil = validUntil.toLocaleDateString();
        // Use the same date source and format as in the property modal
        const dateRegistered = property.date_registered || property.created_at || new Date();
        const formattedRegistrationDate = dateRegistered ? new Date(dateRegistered).toLocaleDateString() : new Date().toLocaleDateString();

        // Populate certificate data
        document.getElementById('certificate-id').textContent = certificateId;
        document.getElementById('cert-property-id').textContent = property.property_id || 'N/A';
        document.getElementById('cert-address').textContent = property.address || 'Not specified';
        document.getElementById('cert-size').textContent = property.size ? `${property.size} sqm` : 'Not specified';
        document.getElementById('cert-type').textContent = property.type || 'Not specified';
        document.getElementById('cert-date').textContent = formattedRegistrationDate;

        // Owner information - use the most complete data available
        const firstName = propertyOwner.first_name || propertyOwner.firstName || '';
        const lastName = propertyOwner.last_name || propertyOwner.lastName || '';
        const username = propertyOwner.username || '';
        const email = propertyOwner.email || '';

        const fullName = (firstName || lastName)
            ? `${firstName} ${lastName}`.trim()
            : (username || 'Property Owner');

        // Update the DOM with user data
        ownerNameElement.textContent = fullName;
        ownerEmailElement.textContent = email || 'Email not available';

        // Certificate metadata
        document.getElementById('cert-issue-date').textContent = formattedCurrentDate;
        document.getElementById('verification-code').textContent = verificationCode;
        document.getElementById('valid-until').textContent = formattedValidUntil;

        // LandChain signature is now static in the HTML

        // Generate barcode using the certificate ID
        generateBarcode('barcode-image', certificateId);

        // Show modal
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    } catch (error) {
        console.error('Error loading user data for certificate:', error);
        // Fallback to local storage data if API call fails
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        const ownerNameElement = document.getElementById('cert-owner-name');
        const ownerEmailElement = document.getElementById('cert-owner-email');

        ownerNameElement.textContent = user.first_name && user.last_name
            ? `${user.first_name} ${user.last_name}`
            : (user.username || 'Property Owner');

        ownerEmailElement.textContent = user.email || 'Email not available';

        // Show modal even if there was an error
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }
}

// Function to close certificate modal
function closeCertificateModal() {
    const modal = document.getElementById('certificateModal');
    if (modal) {
        modal.classList.add('hidden');
        document.body.style.overflow = 'auto';
    }
}

// Function to download certificate as PDF
async function downloadCertificate() {
    try {
        const element = document.getElementById('certificateModal');
        if (!element) {
            throw new Error('Certificate content not found');
        }

        // Show loading state
        const originalText = document.querySelector('button[onclick="downloadCertificate()"]').innerHTML;
        const downloadBtn = document.querySelector('button[onclick="downloadCertificate()"]');
        downloadBtn.disabled = true;
        downloadBtn.innerHTML = `
            <svg class="animate-spin -ml-1 mr-2 h-5 w-5 text-gray-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Generating PDF...
        `;

        // Import html2pdf.js dynamically
        const { default: html2pdf } = await import('https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.1/dist/html2pdf.bundle.min.js');

        // Get current date for filename
        const today = new Date();
        const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

        // Clone the element to avoid affecting the original
        const elementToPrint = element.cloneNode(true);

        // Remove buttons from the cloned element
        const buttons = elementToPrint.querySelector('.bg-gray-50');
        if (buttons) {
            buttons.remove();
        }

        // Add print-specific styles
        const style = document.createElement('style');
        style.textContent = `
            @media print {
                body * {
                    visibility: hidden;
                }
                #certificateModal, #certificateModal * {
                    visibility: visible;
                }
                #certificateModal {
                    position: absolute;
                    left: 0;
                    top: 0;
                    width: 100%;
                    margin: 0;
                    padding: 0;
                }
                .no-print {
                    display: none !important;
                }
            }
        `;
        elementToPrint.appendChild(style);

        // Generate PDF
        const opt = {
            margin: 10,
            filename: `LandChain_Certificate_${dateStr}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: {
                scale: 2,
                useCORS: true,
                logging: true,
                letterRendering: true
            },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        // Create a temporary container for the PDF generation
        const tempContainer = document.createElement('div');
        tempContainer.style.position = 'absolute';
        tempContainer.style.left = '-9999px';
        tempContainer.appendChild(elementToPrint);
        document.body.appendChild(tempContainer);

        // Generate and download the PDF
        await html2pdf().set(opt).from(elementToPrint).save();

        // Clean up
        document.body.removeChild(tempContainer);

        // Show success message
        showToast('Certificate downloaded successfully', 'success');

    } catch (error) {
        console.error('Error generating PDF:', error);
        showToast('Failed to generate PDF. Please try again.', 'error');
    } finally {
        // Restore button state
        const downloadBtn = document.querySelector('button[onclick="downloadCertificate()"]');
        if (downloadBtn) {
            downloadBtn.disabled = false;
            downloadBtn.innerHTML = `
                <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path>
                </svg>
                Download PDF
            `;
        }
    }
}

// Function to print certificate
function printCertificate() {
    try {
        const element = document.getElementById('certificateModal');
        if (!element) {
            throw new Error('Certificate content not found');
        }

        // Clone the element to avoid affecting the original
        const elementToPrint = element.cloneNode(true);

        // Remove buttons from the cloned element
        const buttons = elementToPrint.querySelector('.bg-gray-50');
        if (buttons) {
            buttons.remove();
        }

        // Add print-specific styles
        const style = document.createElement('style');
        style.textContent = `
            @media print {
                body * {
                    visibility: hidden;
                }
                #certificateModal, #certificateModal * {
                    visibility: visible;
                }
                #certificateModal {
                    position: absolute;
                    left: 0;
                    top: 0;
                    width: 100%;
                    margin: 0;
                    padding: 0;
                }
                .no-print {
                    display: none !important;
                }
            }
        `;
        elementToPrint.appendChild(style);

        // Create a temporary container for printing
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>LandChain Certificate</title>
                <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css">
                <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
                <style>
                    @page { size: auto; margin: 0mm; }
                    body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                </style>
            </head>
            <body class="bg-white">
                ${elementToPrint.outerHTML}
                <script>
                    window.onload = function() {
                        window.print();
                        setTimeout(function() {
                            window.close();
                        }, 1000);
                    };
                <\/script>
            </body>
            </html>
        `);
        printWindow.document.close();

    } catch (error) {
        console.error('Error printing certificate:', error);
        showToast('Failed to open print dialog. Please try again.', 'error');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    // Close property modal when clicking outside content
    const modal = document.getElementById('propertyModal');

    // Close certificate modal when clicking close button or outside content
    const certificateModal = document.getElementById('certificateModal');
    const closeButtons = document.querySelectorAll('.close-certificate-modal');

    closeButtons.forEach(button => {
        button.addEventListener('click', () => {
            closeCertificateModal();
        });
    });

    // Close modal when clicking outside content
    if (certificateModal) {
        certificateModal.addEventListener('click', (e) => {
            if (e.target === certificateModal) {
                closeCertificateModal();
            }
        });
    }

    // Close modal when pressing Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeCertificateModal();
        }
    });
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal || e.target.closest('.close-modal')) {
                closePropertyModal();
            }
        });

        // Close on Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
                closePropertyModal();
            }
        });
    }
});

function renderUserProperties(properties) {
    const container = document.getElementById('userProperties');
    if (!container) return;

    if (properties.length === 0) {
        container.innerHTML = `
            <div class="text-center py-8">
                <p class="text-gray-500 mb-4">No properties found.</p>
                <a href="reg.html" class="bg-[#53d22c] text-white px-4 py-2 rounded hover:bg-[#44b71f]">
                    Register Your First Property
                </a>
            </div>
        `;
        return;
    }

    // Create table for properties list
    let propertiesHTML = `
        <div class="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div class="overflow-x-auto">
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Property ID
                            </th>
                            <th scope="col" class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200">
    `;

    // Add each property as a row in the table
    properties.forEach(property => {
        const isRegistered = property.status === 'registered';
        const isApproved = property.approved_by_commissioner === true;
        const showCertificate = isRegistered && isApproved;

        propertiesHTML += `
            <tr class="hover:bg-gray-50">
                <td class="px-6 py-4 whitespace-nowrap">
                    <div class="flex items-center">
                        <div class="flex-shrink-0 h-10 w-10 flex items-center justify-center rounded-full bg-gray-100">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                        </div>
                        <div class="ml-4">
                            <div class="text-sm font-medium text-gray-900">${property.property_id}</div>
                            <div class="text-sm text-gray-500">${property.address || 'Address not available'}</div>
                            <div class="text-xs text-gray-400 mt-1">
                                ${property.size || 'Size not specified'} • ${property.type || 'Type not specified'}
                                ${property.status === 'pending_verification' ? ' • <span class="text-yellow-600 font-medium">Pending Approval</span>' : ''}
                                ${property.status === 'registered' ? ' • <span class="text-green-600 font-medium">Registered</span>' : ''}
                            </div>
                        </div>
                    </div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button onclick="openPropertyModal(${JSON.stringify(property).replace(/"/g, '&quot;')})" class="text-indigo-600 hover:text-indigo-900 focus:outline-none mr-4">
                        View
                    </button>
                    <button onclick="deleteProperty('${property.property_id}', '${property.status}', '${property.address}')" class="text-red-600 hover:text-red-900 focus:outline-none">
                        Delete
                    </button>
                </td>
            </tr>
        `;
    });

    // Close table tags
    propertiesHTML += `
                    </tbody>
                </table>
            </div>
        </div>
    `;

    container.innerHTML = propertiesHTML;
}

// Function to view documents
function viewDocument(filename) {
    if (!filename) {
        showToast('Document not available', 'error');
        return;
    }

    // Open document in new tab/window
    const documentUrl = `/api/uploads/documents/${filename}`;
    window.open(documentUrl, '_blank');
}

// Function to delete property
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

                // Add tx_hash to delete request if available
                if (result.hash) {
                    showToast(`Blockchain TX: ${window.Blockchain.formatTxHash(result.hash)}`, 'info');
                    // We'll append it to the URL since DELETE bodies are not always supported
                    propertyId += `?tx_hash=${result.hash}`;
                }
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