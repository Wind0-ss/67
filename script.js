// =============================================
// 67 Motion Clicker - Core Game Logic
// =============================================

// ---- DOM References ----
const DOM = {
    scoreCounter: document.getElementById('score-counter'),
    scoreContainer: document.getElementById('score-container'),
    handLeft: document.getElementById('hand-left'),
    handRight: document.getElementById('hand-right'),
    touchLeft: document.getElementById('touch-zone-left'),
    touchRight: document.getElementById('touch-zone-right'),
    mainCharacter: document.getElementById('main-character'),
    // Panels & Badges
    leaderboardBtn: document.getElementById('leaderboard-btn'),
    closeLeaderboardBtn: document.getElementById('close-leaderboard-btn'),
    leaderboardPanel: document.getElementById('leaderboard-panel'),
    leaderboardList: document.getElementById('leaderboard-list'),
    avatarBtn: document.getElementById('avatar-btn'),
    closeAvatarBtn: document.getElementById('close-avatar-btn'),
    avatarPanel: document.getElementById('avatar-panel'),
    nicknameInput: document.getElementById('nickname-input'),
    avatarOptions: document.querySelectorAll('.avatar-option'),
    badgeAvatarPreview: document.getElementById('badge-avatar-preview'),
    badgeName: document.getElementById('badge-name'),
};

// ---- State ----
let state = {
    score: 0,
    motion: 'idle', // 'idle', 'left', 'right'
    accumulator: 0,
    countryCode: 'TH',
    nickname: 'Guest',
    avatar: 'cat' // 'cat' or 'steve'
};

// ---- Initialize ----
function init() {
    // Load score
    const savedScore = localStorage.getItem('67_motion_score');
    if (savedScore) {
        state.score = parseInt(savedScore, 10);
        updateScoreDisplay();
    }

    // Determine country
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz.includes('Bangkok')) state.countryCode = 'TH';
    else if (tz.includes('Tokyo')) state.countryCode = 'JP';
    else if (tz.includes('America')) state.countryCode = 'US';

    // Load Player Profile
    const savedName = localStorage.getItem('67_motion_nickname');
    if (savedName) {
        state.nickname = savedName;
    } else {
        state.nickname = 'Guest_' + Math.floor(1000 + Math.random() * 9000);
        localStorage.setItem('67_motion_nickname', state.nickname);
    }
    DOM.nicknameInput.value = state.nickname;

    let savedAvatar = localStorage.getItem('67_motion_avatar');
    const validAvatars = ['cat', 'steve', 'koreacat', 'chillguy', 'musclefrog'];
    if (!validAvatars.includes(savedAvatar)) {
        savedAvatar = 'cat';
    }
    state.avatar = savedAvatar;
    applyAvatar(state.avatar);
    updateProfileDisplay();

    setupEventListeners();

    // Backend sync
    setInterval(submitAccumulatedScore, 10000);
    setInterval(fetchLeaderboard, 5000);
    fetchLeaderboard();
}

// ---- Score Logic ----
function addScore() {
    state.score++;
    state.accumulator++;
    updateScoreDisplay();
    localStorage.setItem('67_motion_score', state.score);
}

function updateScoreDisplay() {
    DOM.scoreCounter.textContent = state.score.toLocaleString();
}

// ---- Motion Logic ----
function setMotion(direction) {
    if (state.motion === direction) return;
    state.motion = direction;

    // Reset hands
    DOM.handLeft.classList.remove('raised');
    DOM.handRight.classList.remove('raised');

    if (state.avatar === 'koreacat') {
        if (direction === 'idle') {
            DOM.mainCharacter.src = 'koreacat_idle.png';
        } else {
            DOM.mainCharacter.src = 'koreacat_active.png';
            addScore();
        }
    } else if (state.avatar === 'chillguy') {
        if (direction === 'idle') {
            DOM.mainCharacter.src = 'chillguy_idle.png';
        } else if (direction === 'left') {
            DOM.mainCharacter.src = 'chillguy_left.png';
            addScore();
        } else if (direction === 'right') {
            DOM.mainCharacter.src = 'chillguy_right.png';
            addScore();
        }
    } else if (state.avatar === 'musclefrog') {
        if (direction === 'idle') {
            DOM.mainCharacter.src = 'musclefrog_idle.png';
        } else if (direction === 'left') {
            DOM.mainCharacter.src = 'musclefrog_left.png';
            addScore();
        } else if (direction === 'right') {
            DOM.mainCharacter.src = 'musclefrog_right.png';
            addScore();
        }
    } else {
        if (direction === 'left') {
            DOM.handLeft.classList.add('raised');
            addScore();
        } else if (direction === 'right') {
            DOM.handRight.classList.add('raised');
            addScore();
        }
    }
}

// ---- Backend Integration ----
async function submitAccumulatedScore() {
    if (state.accumulator === 0) return;
    const scoreToSend = state.accumulator;
    state.accumulator = 0;
    try {
        const response = await fetch('api/submit_score.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ score: scoreToSend, country: state.countryCode })
        });
        const data = await response.json();
        if (!data.success) {
            state.accumulator += scoreToSend;
        }
    } catch (err) {
        state.accumulator += scoreToSend;
    }
}

async function fetchLeaderboard() {
    try {
        const response = await fetch('api/leaderboard.php');
        const data = await response.json();
        renderLeaderboard(data);
    } catch (err) { /* silent */ }
}

function renderLeaderboard(data) {
    DOM.leaderboardList.innerHTML = '';
    if (!data || data.length === 0) {
        DOM.leaderboardList.innerHTML = '<li class="loading">No data yet.</li>';
        return;
    }
    data.forEach(item => {
        const li = document.createElement('li');
        let medal = '';
        if (item.rank === 1) medal = '🥇 ';
        else if (item.rank === 2) medal = '🥈 ';
        else if (item.rank === 3) medal = '🥉 ';
        li.innerHTML = `
            <span class="rank">${item.rank}</span>
            <span class="country">${medal}${getFlagEmoji(item.country)} ${item.country}</span>
            <span class="lb-score">${item.score.toLocaleString()}</span>
        `;
        DOM.leaderboardList.appendChild(li);
    });
}

function getFlagEmoji(countryCode) {
    const codePoints = countryCode.toUpperCase().split('').map(c => 127397 + c.charCodeAt());
    return String.fromCodePoint(...codePoints);
}

// ---- Avatar & Profile Logic ----
function applyAvatar(avatarType) {
    state.avatar = avatarType;
    localStorage.setItem('67_motion_avatar', avatarType);

    // Reset styles
    DOM.mainCharacter.classList.remove('steve-style', 'koreacat-style', 'chillguy-style', 'musclefrog-style');
    DOM.handLeft.classList.remove('steve-style', 'koreacat-style', 'chillguy-style', 'musclefrog-style');
    DOM.handRight.classList.remove('steve-style', 'koreacat-style', 'chillguy-style', 'musclefrog-style');
    DOM.badgeAvatarPreview.classList.remove('steve-badge', 'koreacat-badge', 'chillguy-badge', 'musclefrog-badge');

    // Remove raised class to prevent visual glitches on swap
    DOM.handLeft.classList.remove('raised');
    DOM.handRight.classList.remove('raised');

    if (avatarType === 'cat') {
        DOM.mainCharacter.src = 'c1.png';
        DOM.handLeft.src = 'open-the-palm-of-the-hand-isolated-png.webp';
        DOM.handRight.src = 'open-the-palm-of-the-hand-isolated-png.webp';
    } else if (avatarType === 'steve') {
        DOM.mainCharacter.src = 'steve.png';
        DOM.handLeft.src = 'steve.png';
        DOM.handRight.src = 'steve.png';

        DOM.mainCharacter.classList.add('steve-style');
        DOM.handLeft.classList.add('steve-style');
        DOM.handRight.classList.add('steve-style');
        DOM.badgeAvatarPreview.classList.add('steve-badge');
    } else if (avatarType === 'koreacat') {
        DOM.mainCharacter.src = 'koreacat_idle.png';
        DOM.handLeft.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        DOM.handRight.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

        DOM.mainCharacter.classList.add('koreacat-style');
        DOM.handLeft.classList.add('koreacat-style');
        DOM.handRight.classList.add('koreacat-style');
        DOM.badgeAvatarPreview.classList.add('koreacat-badge');
    } else if (avatarType === 'chillguy') {
        DOM.mainCharacter.src = 'chillguy_idle.png';
        DOM.handLeft.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        DOM.handRight.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

        DOM.mainCharacter.classList.add('chillguy-style');
        DOM.handLeft.classList.add('chillguy-style');
        DOM.handRight.classList.add('chillguy-style');
        DOM.badgeAvatarPreview.classList.add('chillguy-badge');
    } else if (avatarType === 'musclefrog') {
        DOM.mainCharacter.src = 'musclefrog_idle.png';
        DOM.handLeft.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        DOM.handRight.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

        DOM.mainCharacter.classList.add('musclefrog-style');
        DOM.handLeft.classList.add('musclefrog-style');
        DOM.handRight.classList.add('musclefrog-style');
        DOM.badgeAvatarPreview.classList.add('musclefrog-badge');
    }

    // Update active state in panel list
    DOM.avatarOptions.forEach(opt => {
        if (opt.getAttribute('data-avatar') === avatarType) {
            opt.classList.add('active');
        } else {
            opt.classList.remove('active');
        }
    });
}

function updateProfileDisplay() {
    DOM.badgeName.textContent = state.nickname;
    const badgeImg = DOM.badgeAvatarPreview.querySelector('img');
    if (state.avatar === 'cat') {
        badgeImg.src = 'c1.png';
    } else if (state.avatar === 'steve') {
        badgeImg.src = 'steve.png';
    } else if (state.avatar === 'koreacat') {
        badgeImg.src = 'koreacat_idle.png';
    } else if (state.avatar === 'chillguy') {
        badgeImg.src = 'chillguy_idle.png';
    } else if (state.avatar === 'musclefrog') {
        badgeImg.src = 'musclefrog_idle.png';
    }
}

// ---- Event Listeners ----
function setupEventListeners() {
    // Keyboard
    document.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        const key = e.key.toLowerCase();
        if (key === 'a' || key === 'arrowleft') setMotion('left');
        else if (key === 'd' || key === 'arrowright') setMotion('right');
    });
    document.addEventListener('keyup', (e) => {
        const key = e.key.toLowerCase();
        if ((key === 'a' || key === 'arrowleft') && state.motion === 'left') setMotion('idle');
        else if ((key === 'd' || key === 'arrowright') && state.motion === 'right') setMotion('idle');
    });

    // Touch / Mouse zones
    const handleLeftStart  = (e) => { e.preventDefault(); setMotion('left'); };
    const handleLeftEnd    = (e) => { e.preventDefault(); if(state.motion === 'left') setMotion('idle'); };
    const handleRightStart = (e) => { e.preventDefault(); setMotion('right'); };
    const handleRightEnd   = (e) => { e.preventDefault(); if(state.motion === 'right') setMotion('idle'); };

    DOM.touchLeft.addEventListener('mousedown', handleLeftStart);
    DOM.touchLeft.addEventListener('mouseup', handleLeftEnd);
    DOM.touchLeft.addEventListener('mouseleave', handleLeftEnd);
    DOM.touchRight.addEventListener('mousedown', handleRightStart);
    DOM.touchRight.addEventListener('mouseup', handleRightEnd);
    DOM.touchRight.addEventListener('mouseleave', handleRightEnd);

    DOM.touchLeft.addEventListener('touchstart', handleLeftStart, {passive: false});
    DOM.touchLeft.addEventListener('touchend', handleLeftEnd, {passive: false});
    DOM.touchLeft.addEventListener('touchcancel', handleLeftEnd, {passive: false});
    DOM.touchRight.addEventListener('touchstart', handleRightStart, {passive: false});
    DOM.touchRight.addEventListener('touchend', handleRightEnd, {passive: false});
    DOM.touchRight.addEventListener('touchcancel', handleRightEnd, {passive: false});

    // Panel buttons
    DOM.leaderboardBtn.addEventListener('click', () => {
        DOM.leaderboardPanel.classList.remove('hidden');
        fetchLeaderboard();
    });
    DOM.closeLeaderboardBtn.addEventListener('click', () => {
        DOM.leaderboardPanel.classList.add('hidden');
    });

    // Avatar Panel toggle
    DOM.avatarBtn.addEventListener('click', () => {
        DOM.avatarPanel.classList.remove('hidden');
    });
    DOM.closeAvatarBtn.addEventListener('click', () => {
        DOM.avatarPanel.classList.add('hidden');
    });

    // Avatar Selection options clicking
    DOM.avatarOptions.forEach(opt => {
        opt.addEventListener('click', () => {
            const selectedAvatar = opt.getAttribute('data-avatar');
            applyAvatar(selectedAvatar);
            updateProfileDisplay();
        });
    });

    // Nickname change handler
    DOM.nicknameInput.addEventListener('input', (e) => {
        let name = e.target.value.trim();
        if (!name) name = 'Guest';
        state.nickname = name;
        localStorage.setItem('67_motion_nickname', name);
        updateProfileDisplay();
    });
}

// ---- Boot ----
init();
