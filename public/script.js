const socket = io();

// Trạng thái ứng dụng
let myUsername = '';
let myId = null;
let currentChatUserId = null;
const chatHistories = {}; // Lưu trữ tin nhắn theo từng user: { userId: [{ senderId, message, time }] }

// DOM Elements
const loginScreen = document.getElementById('login-screen');
const chatScreen = document.getElementById('chat-screen');
const usernameInput = document.getElementById('username-input');
const joinBtn = document.getElementById('join-btn');
const myNameDisplay = document.getElementById('my-name-display');
const userList = document.getElementById('user-list');
const currentChatName = document.getElementById('current-chat-name');
const messagesContainer = document.getElementById('messages-container');
const inputArea = document.getElementById('input-area');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');

// --- XỬ LÝ ĐĂNG NHẬP ---
joinBtn.addEventListener('click', joinChat);
usernameInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') joinChat(); });

function joinChat() {
    const name = usernameInput.value.trim();
    if (name) {
        myUsername = name;
        socket.emit('join', myUsername);
        
        loginScreen.classList.remove('active');
        chatScreen.classList.add('active');
        myNameDisplay.textContent = `Bạn là: ${myUsername}`;
    }
}

// Lưu ID của mình khi kết nối
socket.on('connect', () => {
    myId = socket.id;
});

// --- CẬP NHẬT DANH SÁCH ONLINE ---
socket.on('update_users', (users) => {
    userList.innerHTML = '';
    
    // Kiểm tra xem người đang chat có bị ngắt kết nối không
    const isCurrentChatOnline = users.some(u => u.id === currentChatUserId);
    if (!isCurrentChatOnline && currentChatUserId !== null) {
        currentChatName.textContent = currentChatName.textContent + " (Đã offline)";
        messageInput.disabled = true;
        sendBtn.disabled = true;
    }

    users.forEach(user => {
        if (user.id !== myId) { // Không hiển thị chính mình
            const li = document.createElement('li');
            li.id = `user-${user.id}`;
            if (user.id === currentChatUserId) li.classList.add('active');
            
            li.innerHTML = `
                <div class="status-dot"></div>
                <span class="user-name-item">${user.username}</span>
                <span class="unread-badge" id="badge-${user.id}">Mới</span>
            `;
            
            li.addEventListener('click', () => selectUserToChat(user.id, user.username));
            userList.appendChild(li);
        }
    });
});

// --- CHỌN USER ĐỂ CHAT RIÊNG ---
function selectUserToChat(userId, username) {
    currentChatUserId = userId;
    
    // Cập nhật UI danh sách
    document.querySelectorAll('#user-list li').forEach(li => li.classList.remove('active'));
    document.getElementById(`user-${userId}`).classList.add('active');
    document.getElementById(`badge-${userId}`).style.display = 'none'; // Ẩn thông báo chưa đọc
    
    // Cập nhật UI khung chat
    currentChatName.textContent = `Đang chat với: ${username}`;
    inputArea.style.display = 'flex';
    messageInput.disabled = false;
    sendBtn.disabled = false;
    messageInput.focus();
    
    renderChatHistory(userId);
}

// --- XỬ LÝ GỬI TIN NHẮN ---
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });

function sendMessage() {
    const text = messageInput.value.trim();
    if (text && currentChatUserId) {
        socket.emit('private_message', {
            receiverId: currentChatUserId,
            message: text
        });
        messageInput.value = '';
    }
}

// --- NHẬN TIN NHẮN ---
socket.on('receive_message', (data) => {
    // Xác định đối tác chat (nếu mình gửi thì đối tác là receiver, nếu mình nhận thì đối tác là sender)
    const partnerId = data.senderId === myId ? data.receiverId : data.senderId;
    
    // Lưu vào lịch sử cục bộ
    if (!chatHistories[partnerId]) chatHistories[partnerId] = [];
    chatHistories[partnerId].push(data);
    
    // Nếu đang mở khung chat với người này thì render ngay
    if (currentChatUserId === partnerId) {
        renderChatHistory(partnerId);
    } else if (data.senderId !== myId) {
        // Nếu không mở khung chat, hiển thị badge thông báo tin nhắn mới
        const badge = document.getElementById(`badge-${partnerId}`);
        if (badge) badge.style.display = 'block';
    }
});

// --- RENDER LỊCH SỬ CHAT ---
function renderChatHistory(userId) {
    messagesContainer.innerHTML = '';
    const history = chatHistories[userId] || [];
    
    if (history.length === 0) {
        messagesContainer.innerHTML = '<div class="empty-state">Chưa có tin nhắn nào. Bắt đầu trò chuyện ngay!</div>';
        return;
    }
    
    history.forEach(msg => {
        const isSentByMe = msg.senderId === myId;
        const msgDiv = document.createElement('div');
        msgDiv.className = `message-wrapper ${isSentByMe ? 'sent' : 'received'}`;
        
        msgDiv.innerHTML = `
            <div class="message-bubble">${msg.message}</div>
            <div class="message-time">${msg.time}</div>
        `;
        messagesContainer.appendChild(msgDiv);
    });
    
    // Cuộn xuống cuối
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}