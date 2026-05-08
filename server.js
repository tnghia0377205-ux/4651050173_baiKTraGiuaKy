const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Phục vụ các file tĩnh trong thư mục public
app.use(express.static('public'));

// Danh sách user đang kết nối
// Định dạng: { socketId: { username: "..." } }
const onlineUsers = {}; 

io.on('connection', (socket) => {
    // Xử lý khi user nhập tên tham gia hệ thống
    socket.on('join', (username) => {
        onlineUsers[socket.id] = { username };
        // Gửi danh sách cập nhật cho toàn bộ client
        io.emit('update_users', Object.entries(onlineUsers).map(([id, user]) => ({ id, username: user.username })));
    });

    // Xử lý chat riêng (Private Chat)
    socket.on('private_message', ({ receiverId, message }) => {
        // Cấu trúc dữ liệu theo yêu cầu: Sender, Receiver, Message, Time
        const time = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        
        const messageData = {
            senderId: socket.id,
            senderName: onlineUsers[socket.id]?.username || "Unknown",
            receiverId: receiverId,
            message: message,
            time: time
        };

        // Gửi tin nhắn tới người nhận
        io.to(receiverId).emit('receive_message', messageData);
        
        // Gửi ngược lại cho người gửi để hiển thị lên màn hình của họ
        socket.emit('receive_message', messageData);
    });

    // Xử lý khi user thoát hoặc mất kết nối
    socket.on('disconnect', () => {
        if (onlineUsers[socket.id]) {
            delete onlineUsers[socket.id];
            // Tự động cập nhật danh sách
            io.emit('update_users', Object.entries(onlineUsers).map(([id, user]) => ({ id, username: user.username })));
        }
    });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`Server đang chạy tại http://localhost:${PORT}`);
});