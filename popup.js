// Store DOM elements
const channelInput = document.getElementById('channelUrl');
const saveButton = document.getElementById('saveChannel');
const channelsList = document.getElementById('channelsList');
const errorElement = document.getElementById('error');

// Default channel logo for fallback
const DEFAULT_LOGO = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0OCIgaGVpZ2h0PSI0OCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiNmZjAwMDAiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cmVjdCB4PSIzIiB5PSI3IiB3aWR0aD0iMTgiIGhlaWdodD0iMTAiIHJ4PSIyIi8+PHBvbHlsaW5lIHBvaW50cz0iOSAxMyAxNSAxMCA5IDciLz48L3N2Zz4=';

// Load saved channels when popup opens
document.addEventListener('DOMContentLoaded', async () => {
    await loadChannels();
});

// Save channel when button is clicked
saveButton.addEventListener('click', () => {
    const url = channelInput.value.trim();
    if (!isValidYouTubeChannelUrl(url)) {
        showError('Please enter a valid YouTube channel URL');
        return;
    }
    saveChannel(url);
});

// Validate YouTube channel URL
function isValidYouTubeChannelUrl(url) {
    try {
        const urlObj = new URL(url);
        return urlObj.hostname === 'www.youtube.com' || urlObj.hostname === 'youtube.com';
    } catch {
        return false;
    }
}

// Show error message
function showError(message) {
    errorElement.textContent = message;
    setTimeout(() => {
        errorElement.textContent = '';
    }, 3000);
}

// Save channel to chrome.storage.local
async function saveChannel(url) {
    try {
        const channelData = await fetchChannelData(url);
        const channels = await getStoredChannels();
        
        // Check if channel already exists
        if (channels.some(ch => ch.url === url)) {
            showError('Channel already bookmarked');
            return;
        }

        channels.push(channelData);
        await new Promise((resolve, reject) => {
            chrome.storage.local.set({ 'favtube_channels': channels }, () => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                } else {
                    resolve();
                }
            });
        });
        
        channelInput.value = '';
        loadChannels();
    } catch (error) {
        showError('Failed to save channel data');
    }
}

// Fetch channel data from YouTube page
async function fetchChannelData(url) {
    try {
        const response = await fetch(url);
        const html = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');

        // Try to get channel name and logo from meta tags
        const channelName = doc.querySelector('meta[property="og:title"]')?.content ||
                           doc.querySelector('meta[name="title"]')?.content ||
                           'Unknown Channel';

        const channelLogo = doc.querySelector('meta[property="og:image"]')?.content ||
                           doc.querySelector('link[rel="icon"]')?.href ||
                           DEFAULT_LOGO;

        return {
            name: channelName,
            logo: channelLogo,
            url: url
        };
    } catch {
        // Return default data if fetch fails
        return {
            name: 'Unknown Channel',
            logo: DEFAULT_LOGO,
            url: url
        };
    }
}

// Get channels from chrome.storage.local
function getStoredChannels() {
    return new Promise((resolve) => {
        chrome.storage.local.get('favtube_channels', (data) => {
            resolve(data.favtube_channels || []);
        });
    });
}

// Load and display channels
async function loadChannels() {
    const channels = await getStoredChannels();
    channelsList.innerHTML = '';

    channels.forEach(channel => {
        const channelElement = createChannelElement(channel);
        channelsList.appendChild(channelElement);
    });
}

// Create channel element
function createChannelElement(channel) {
    const div = document.createElement('div');
    div.className = 'channel-item';
    
    div.innerHTML = `
        <img src="${channel.logo}" alt="${channel.name}" class="channel-logo" onerror="this.src='${DEFAULT_LOGO}'">
        <div class="channel-info">
            <div class="channel-name">${channel.name}</div>
        </div>
        <button class="delete-btn">×</button>
    `;

    // Open channel in new tab when clicked
    div.addEventListener('click', (e) => {
        if (!e.target.classList.contains('delete-btn')) {
            window.open(channel.url, '_blank');
        }
    });

    // Delete channel when delete button is clicked
    div.querySelector('.delete-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        deleteChannel(channel.url);
    });

    return div;
}

// Delete channel from chrome.storage.local
async function deleteChannel(url) {
    let channels = await getStoredChannels();
    channels = channels.filter(ch => ch.url !== url);
    await new Promise((resolve) => {
        chrome.storage.local.set({ 'favtube_channels': channels }, resolve);
    });
    loadChannels();
}