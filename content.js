// Constants for selectors and styles
const CHANNEL_URL_PATTERNS = [
    /^https:\/\/www\.youtube\.com\/@[\w-]+/,
    /^https:\/\/www\.youtube\.com\/channel\/[\w-]+/
];

const BUTTON_ID = 'favtube-save-button';
const BUTTON_STYLES = `
    .favtube-save-button {
        background: #ff0000;
        color: white;
        border: none;
        border-radius: 18px;
        padding: 10px 16px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        margin-left: 8px;
        transition: background-color 0.2s;
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .favtube-save-button:hover {
        background: #cc0000;
    }
    .favtube-save-button.saved {
        background: #666;
        cursor: default;
    }
    .favtube-save-button .spinner {
        width: 16px;
        height: 16px;
        border: 2px solid #fff;
        border-top: 2px solid transparent;
        border-radius: 50%;
        animation: spin 1s linear infinite;
        display: none;
    }
    .favtube-save-button.loading .spinner {
        display: block;
    }
    @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
`;

// Inject styles
const styleSheet = document.createElement('style');
styleSheet.textContent = BUTTON_STYLES;
document.head.appendChild(styleSheet);

// Create and inject save button
function createSaveButton() {
    const button = document.createElement('button');
    button.id = BUTTON_ID;
    button.className = 'favtube-save-button';
    button.innerHTML = `
        <span class="spinner"></span>
        <span class="text">Save Channel</span>
    `;
    return button;
}

// Extract channel data from the page
async function extractChannelData() {
    const channelName = document.querySelector('yt-formatted-string.ytd-channel-name')?.textContent?.trim() ||
                       document.querySelector('meta[property="og:title"]')?.content ||
                       'Unknown Channel';

    const channelLogo = document.querySelector('yt-img-shadow.ytd-channel-avatar img')?.src ||
                       document.querySelector('meta[property="og:image"]')?.content ||
                       '';

    return {
        name: channelName,
        logo: channelLogo,
        url: window.location.href
    };
}

// Check if channel is already saved
async function isChannelSaved(url) {
    return new Promise(resolve => {
        chrome.storage.local.get('favtube_channels', data => {
            const channels = data.favtube_channels || [];
            resolve(channels.some(ch => ch.url === url));
        });
    });
}

// Save channel data
async function saveChannel(channelData) {
    return new Promise((resolve, reject) => {
        chrome.storage.local.get('favtube_channels', data => {
            const channels = data.favtube_channels || [];
            channels.push(channelData);
            chrome.storage.local.set({ favtube_channels: channels }, () => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                } else {
                    resolve();
                }
            });
        });
    });
}

// Handle button click
async function handleSaveClick(button) {
    if (button.classList.contains('saved') || button.classList.contains('loading')) {
        return;
    }

    button.classList.add('loading');
    
    try {
        const channelData = await extractChannelData();
        await saveChannel(channelData);
        
        button.classList.remove('loading');
        button.classList.add('saved');
        button.querySelector('.text').textContent = 'Channel Saved';
    } catch (error) {
        console.error('Failed to save channel:', error);
        button.classList.remove('loading');
        button.querySelector('.text').textContent = 'Error';
        setTimeout(() => {
            button.querySelector('.text').textContent = 'Save Channel';
        }, 2000);
    }
}

// Check if current page is a channel page
function isChannelPage() {
    return CHANNEL_URL_PATTERNS.some(pattern => pattern.test(window.location.href));
}

// Main function to handle button injection
async function injectSaveButton() {
    if (!isChannelPage()) return;

    // Remove existing button if present
    const existingButton = document.getElementById(BUTTON_ID);
    if (existingButton) {
        existingButton.remove();
    }

    // Find the subscribe button container
    const subscribeContainer = document.querySelector('#subscribe-button');
    if (!subscribeContainer) return;

    // Check if channel is already saved
    const isSaved = await isChannelSaved(window.location.href);
    
    // Create and inject the button
    const saveButton = createSaveButton();
    if (isSaved) {
        saveButton.classList.add('saved');
        saveButton.querySelector('.text').textContent = 'Channel Saved';
    } else {
        saveButton.addEventListener('click', () => handleSaveClick(saveButton));
    }
    
    subscribeContainer.parentElement.appendChild(saveButton);
}

// Set up MutationObserver to handle YouTube's SPA behavior
const observer = new MutationObserver(() => {
    if (isChannelPage()) {
        injectSaveButton();
    }
});

// Start observing
observer.observe(document.body, {
    childList: true,
    subtree: true
});

// Initial check
injectSaveButton();