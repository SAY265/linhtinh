/**
 * Neon Velocity - Game Logic & Web Serial PWM Bridge (3 Lanes & Arrow Boost)
 * - Xe chạy trên 1 trong 3 làn đường nằm ngang.
 * - Nhấn phím A để lên làn trên, nhấn S để xuống làn dưới.
 * - Mỗi lần bấm A hoặc S, đèn LED tương ứng (GP15/GP16) nháy sáng 1 lần (150ms).
 * - Giao tiếp cổng Serial đã được tối ưu hóa: Chỉ gửi tín hiệu khi trạng thái LED thay đổi.
 * - Sửa lỗi đệ quy vô hạn khi ngắt kết nối/lỗi truyền tin giúp game không bị đóng băng.
 * - Mũi tên bay thẳng ngang dọc theo 3 làn đường từ trái qua phải hoặc phải qua trái.
 * - Thời gian xuất hiện (spawn interval) có thể điều chỉnh qua ô nhập số trên web.
 * - Giữ phím Space (hoặc nút tăng tốc) để làm tăng tốc độ di chuyển của tất cả các mũi tên.
 * - Tất cả thông số hiển thị dạng số nguyên (int).
 */

// --- Cấu hình cổng Serial ---
let serialPort = null;
let serialWriter = null;
const textEncoder = new TextEncoder();

// Biến lưu trạng thái LED đã gửi lần cuối để tối ưu hóa truyền tin (chống nghẹt hàng đợi)
let lastSentLeft = -1;
let lastSentRight = -1;

// --- Các phần tử DOM ---
const btnConnect = document.getElementById('btn-connect');
const statusIndicator = document.getElementById('status-indicator');
const statusText = document.getElementById('status-text');
const rpmValue = document.getElementById('rpm-value');
const scoreVal = document.getElementById('score-val');
const highScoreVal = document.getElementById('high-score-val');
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const startScreen = document.getElementById('start-screen');
const btnStartGame = document.getElementById('btn-start-game');
const gameOverScreen = document.getElementById('game-over-screen');
const btnRestart = document.getElementById('btn-restart');
const finalScoreVal = document.getElementById('final-score-val');

// Ô cấu hình thời gian xuất hiện mũi tên
const inputSpawnInterval = document.getElementById('input-spawn-interval');

// Hiển thị tốc độ mũi tên
const arrowSpeedVal = document.getElementById('arrow-speed-val');

// Các thanh chỉ báo độ sáng LED trên Dashboard
const leftLedFill = document.getElementById('left-led-fill');
const leftLedVal = document.getElementById('left-led-val');
const rightLedFill = document.getElementById('right-led-fill');
const rightLedVal = document.getElementById('right-led-val');

// Nút cảm ứng trên màn hình
const btnMoveLeft = document.getElementById('btn-move-left');   // LÊN LÀN (A)
const btnMoveRight = document.getElementById('btn-move-right'); // XUỐNG LÀN (S)
const btnAccelerate = document.getElementById('btn-accelerate'); // TĂNG TỐC MŨI TÊN (Giữ Space)

// --- Khởi tạo thông số game ---
let gameActive = false;
let score = 0;
let highScore = localStorage.getItem('neon_high_score') || 0;
highScoreVal.textContent = Math.round(highScore);

// Hệ thống làn đường (3 làn nằm ngang)
const lanes = [110, 200, 290];
let currentLane = 1; // Bắt đầu ở làn giữa (làn 1)
let targetY = lanes[currentLane];

// Thông số Xe
const car = {
    x: 150, // Cố định vị trí X của xe ở phía bên trái màn hình
    y: lanes[currentLane],
    width: 80,
    height: 30,
    wheelRadius: 12,
    wheelRotation: 0,
    color: '#bd00ff'
};

// --- Trạng thái LED (Chớp tắt nháy 1 lần khi ấn A/S) ---
let leftLedBlinkTime = 0.0;
let leftLedBrightness = 0; // 0 hoặc 255

let rightLedBlinkTime = 0.0;
let rightLedBrightness = 0; // 0 hoặc 255

// Vòng quay bánh xe ảo (RPM)
let virtualRpm = 150.0; // RPM cơ bản khi xe chạy bình thường

// --- Chướng ngại vật (Mũi tên chạy ngang) ---
let arrows = [];
let arrowSpawnTimer = 0;
const baseArrowSpeed = 200;    // Tốc độ ngang cơ bản (px/s)
let arrowSpeedMultiplier = 1.0; // Hệ số nhân tốc độ mũi tên (khi giữ Space)
let isSpaceHeld = false;

// Hệ thống hạt bụi/lửa (Visual effects)
let particles = [];

// Offset của đường đi tạo hiệu ứng cuộn (scrolling)
let roadOffset = 0;

// Theo dõi thời gian khung hình
let lastTime = 0;


// --- 1. Xử lý Kết nối Web Serial API ---

async function connectSerial() {
    if (!('serial' in navigator)) {
        alert('Trình duyệt của bạn không hỗ trợ Web Serial API. Bạn vẫn có thể chơi game offline bình thường!');
        return;
    }

    try {
        serialPort = await navigator.serial.requestPort();
        await serialPort.open({ baudRate: 115200 });
        serialWriter = serialPort.writable.getWriter();
        
        statusIndicator.className = 'status-dot connected';
        statusText.textContent = 'Đã kết nối RP2040';
        btnConnect.textContent = 'NGẮT KẾT NỐI';
        btnConnect.classList.remove('btn-primary');
        btnConnect.classList.add('btn-secondary');
        
        // Reset biến trạng thái gửi lần cuối
        lastSentLeft = -1;
        lastSentRight = -1;
        
        // Gửi trạng thái tắt ban đầu để đồng bộ
        sendLEDState(0, 0);

    } catch (error) {
        console.error('Lỗi kết nối Serial:', error);
        statusIndicator.className = 'status-dot disconnected';
        statusText.textContent = 'Lỗi kết nối';
    }
}

async function disconnectSerial() {
    // Lưu lại tham chiếu writer và gán null ngay lập tức để triệt tiêu hoàn toàn đệ quy vòng lặp vô hạn
    const writer = serialWriter;
    serialWriter = null; 
    
    if (writer) {
        try {
            // Thử gửi lệnh tắt đèn trực tiếp bằng writer cục bộ
            const data = `LED:0,0\n`;
            await writer.write(textEncoder.encode(data));
            writer.releaseLock();
        } catch (e) {
            console.error('Lỗi khi ghi lệnh tắt LED trong khi ngắt kết nối:', e);
        }
    }

    if (serialPort) {
        try {
            await serialPort.close();
        } catch (e) {
            console.error(e);
        }
        serialPort = null;
    }

    statusIndicator.className = 'status-dot disconnected';
    statusText.textContent = 'Đang ngắt kết nối';
    btnConnect.textContent = 'KẾT NỐI RP2040';
    btnConnect.classList.remove('btn-secondary');
    btnConnect.classList.add('btn-primary');
}

// Hàm gửi dữ liệu Serial trực tiếp và không chặn (event-driven)
async function sendLEDState(left, right) {
    if (serialWriter) {
        try {
            const data = `LED:${left},${right}\n`;
            await serialWriter.write(textEncoder.encode(data));
        } catch (err) {
            console.error('Lỗi gửi dữ liệu Serial (Tự động ngắt kết nối):', err);
            disconnectSerial(); 
        }
    }
}

btnConnect.addEventListener('click', () => {
    if (serialPort) {
        disconnectSerial();
    } else {
        connectSerial();
    }
});


// --- 2. Xử lý Sự kiện Di chuyển Làn & Tăng tốc Mũi tên (A / S / Space) ---

// Chuyển lên làn trên (Ấn A)
function moveUp() {
    if (currentLane > 0) {
        currentLane--;
        targetY = lanes[currentLane];
        // Kích hoạt nháy đèn trái GP15 trong 150ms
        leftLedBlinkTime = 0.15;
        leftLedBrightness = 255;
    }
}

// Chuyển xuống làn dưới (Ấn S)
function moveDown() {
    if (currentLane < lanes.length - 1) {
        currentLane++;
        targetY = lanes[currentLane];
        // Kích hoạt nháy đèn phải GP16 trong 150ms
        rightLedBlinkTime = 0.15;
        rightLedBrightness = 255;
    }
}

// Biến lưu trạng thái chống lặp phím khi giữ
let aKeyWasPressed = false;
let sKeyWasPressed = false;

// Lắng nghe bàn phím
window.addEventListener('keydown', (e) => {
    if (!gameActive) return;

    // Phím đi lên (A, W, ArrowUp)
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (!aKeyWasPressed) {
            moveUp();
            aKeyWasPressed = true;
        }
        e.preventDefault();
    }
    // Phím đi xuống (S, ArrowDown) - Đã bỏ W và W để tránh xung đột hành vi
    if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        if (!sKeyWasPressed) {
            moveDown();
            sKeyWasPressed = true;
        }
        e.preventDefault();
    }
    // Giữ Space để tăng tốc mũi tên
    if (e.key === ' ' || e.key === 'Spacebar') {
        isSpaceHeld = true;
        e.preventDefault();
    }
});

window.addEventListener('keyup', (e) => {
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        aKeyWasPressed = false;
    }
    if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        sKeyWasPressed = false;
    }
    if (e.key === ' ' || e.key === 'Spacebar') {
        isSpaceHeld = false;
    }
});

// Điều khiển qua nút cảm ứng màn hình
btnMoveLeft.addEventListener('click', () => {
    if (gameActive) moveUp();
});

btnMoveRight.addEventListener('click', () => {
    if (gameActive) moveDown();
});

// Giữ nút tăng tốc mũi tên
btnAccelerate.addEventListener('mousedown', () => { isSpaceHeld = true; });
btnAccelerate.addEventListener('mouseup', () => { isSpaceHeld = false; });
btnAccelerate.addEventListener('mouseleave', () => { isSpaceHeld = false; });

btnAccelerate.addEventListener('touchstart', (e) => { isSpaceHeld = true; e.preventDefault(); }, { passive: false });
btnAccelerate.addEventListener('touchend', (e) => { isSpaceHeld = false; e.preventDefault(); }, { passive: false });


// --- 3. Logic Trò Chơi (Game Loop & Physics) ---

function startGame() {
    score = 0;
    arrows = [];
    particles = [];
    currentLane = 1;
    targetY = lanes[currentLane];
    car.y = targetY;
    
    leftLedBlinkTime = 0;
    leftLedBrightness = 0;
    rightLedBlinkTime = 0;
    rightLedBrightness = 0;
    isSpaceHeld = false;
    
    lastSentLeft = -1;
    lastSentRight = -1;
    
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    
    gameActive = true;
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function gameOver() {
    gameActive = false;
    
    // Tắt đèn LED ngay lập tức và đồng bộ cổng Serial
    leftLedBrightness = 0;
    rightLedBrightness = 0;
    sendLEDState(0, 0);
    
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('neon_high_score', highScore);
        highScoreVal.textContent = Math.round(highScore);
    }
    
    finalScoreVal.textContent = Math.round(score);
    gameOverScreen.classList.remove('hidden');
}

// Bắn mũi tên đi ngang trên 1 trong 3 làn đường
function spawnArrow() {
    const laneIndex = Math.floor(Math.random() * 3);
    const arrowY = lanes[laneIndex];
    
    // Hướng bắn ngẫu nhiên: 50% Trái qua phải, 50% Phải qua trái
    const spawnFromLeft = Math.random() > 0.5;
    const startX = spawnFromLeft ? -30 : canvas.width + 30;
    
    // Vận tốc gốc hướng ngang (vx), vy = 0 vì đi thẳng trên làn
    const direction = spawnFromLeft ? 1 : -1;
    const speed = baseArrowSpeed * direction;

    arrows.push({
        x: startX,
        y: arrowY,
        vx: speed,
        vy: 0,
        width: 30,
        height: 12,
        direction: direction,
        color: spawnFromLeft ? '#00f2fe' : '#f43f5e'
    });
}

// Tạo hạt phát sáng
function createParticles(x, y, color, count, type) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 4,
            vy: (Math.random() - 0.5) * 4,
            size: Math.random() * 3 + 2,
            color: color,
            alpha: 1.0,
            decay: type === 'dust' ? 0.04 : 0.02 + Math.random() * 0.02
        });
    }
}

// Cập nhật cơ chế vật lý
function update(dt) {
    // --- Tính toán tốc độ Mũi tên khi Giữ Space ---
    if (isSpaceHeld) {
        arrowSpeedMultiplier = 2.5; // Tăng tốc độ mũi tên lên gấp 2.5 lần
        virtualRpm = 450.0;         // Tăng tốc độ cuộn đường tương ứng
    } else {
        arrowSpeedMultiplier = 1.0;
        virtualRpm = 150.0;
    }

    // Hiển thị tốc độ mũi tên dạng số nguyên (int)
    const currentArrowSpeedDisplay = Math.round(baseArrowSpeed * arrowSpeedMultiplier);
    arrowSpeedVal.textContent = currentArrowSpeedDisplay;

    // Hiển thị RPM dạng số nguyên (int)
    rpmValue.textContent = Math.round(virtualRpm);

    // --- Xử lý Nhấp nháy LED khi chuyển làn ---
    // LED Trái (GP15)
    if (leftLedBlinkTime > 0) {
        leftLedBlinkTime -= dt;
        leftLedBrightness = 255;
    } else {
        leftLedBlinkTime = 0;
        leftLedBrightness = 0;
    }

    // LED Phải (GP16)
    if (rightLedBlinkTime > 0) {
        rightLedBlinkTime -= dt;
        rightLedBrightness = 255;
    } else {
        rightLedBlinkTime = 0;
        rightLedBrightness = 0;
    }

    // --- TỐI ƯU HÓA TRUYỀN DỮ LIỆU SERIAL (Chỉ gửi khi có sự thay đổi trạng thái bật/tắt) ---
    const sendLeft = leftLedBrightness > 0 ? 255 : 0;
    const sendRight = rightLedBrightness > 0 ? 255 : 0;
    
    if (sendLeft !== lastSentLeft || sendRight !== lastSentRight) {
        sendLEDState(sendLeft, sendRight);
        lastSentLeft = sendLeft;
        lastSentRight = sendRight;
    }

    // Cập nhật giao diện thanh tiến trình độ sáng LED (Dạng Int 0% hoặc 100%)
    const leftPercent = leftLedBrightness > 0 ? 100 : 0;
    leftLedFill.style.width = `${leftPercent}%`;
    leftLedVal.textContent = `${leftPercent}%`;

    const rightPercent = rightLedBrightness > 0 ? 100 : 0;
    rightLedFill.style.width = `${rightPercent}%`;
    rightLedVal.textContent = `${rightPercent}%`;

    // --- Cập nhật Xe (Chuyển làn mượt mà) ---
    car.y += (targetY - car.y) * 14 * dt;

    // Quay bánh xe tương ứng với RPM ảo
    const angularSpeed = (virtualRpm * 2 * Math.PI) / 60;
    car.wheelRotation += angularSpeed * dt;

    // Cuộn vạch ngăn cách đường
    roadOffset -= virtualRpm * 0.6 * dt;
    if (roadOffset <= -100) roadOffset = 0;

    // Tích lũy điểm số dạng số nguyên (tăng nhanh hơn khi giữ Space)
    score += (isSpaceHeld ? 25 : 10) * dt;
    scoreVal.textContent = Math.round(score);

    // Tạo bụi bánh xe
    if (Math.random() < 0.25) {
        createParticles(car.x - 20, car.y + 12, '#64748b', 1, 'dust');
        createParticles(car.x + 20, car.y + 12, '#64748b', 1, 'dust');
    }

    // Cập nhật hạt
    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
            particles.splice(i, 1);
        }
    }

    // --- Tạo & cập nhật mũi tên chạy ngang ---
    arrowSpawnTimer += dt * 1000;
    
    // Lấy khoảng thời gian xuất hiện mũi tên từ ô nhập số trên web (mặc định 1500ms)
    let currentSpawnInterval = parseInt(inputSpawnInterval.value);
    if (isNaN(currentSpawnInterval) || currentSpawnInterval < 200) {
        currentSpawnInterval = 1500; // Bảo vệ nếu người dùng nhập sai
    }
    
    if (arrowSpawnTimer >= currentSpawnInterval) {
        spawnArrow();
        arrowSpawnTimer = 0;
    }

    for (let i = arrows.length - 1; i >= 0; i--) {
        let arrow = arrows[i];
        
        // Cập nhật vị trí X dựa trên tốc độ và hệ số nhân tăng tốc (Space)
        arrow.x += arrow.vx * arrowSpeedMultiplier * dt;

        // Va chạm xe (Bounding Box)
        const carLeft = car.x - car.width/2;
        const carRight = car.x + car.width/2;
        const carTop = car.y - car.height/2 - 4;
        const carBottom = car.y + car.height/2 + car.wheelRadius;

        const arrowHalfW = arrow.width / 2;
        const arrowHalfH = arrow.height / 2;
        const arrowLeft = arrow.x - arrowHalfW;
        const arrowRight = arrow.x + arrowHalfW;
        const arrowTop = arrow.y - arrowHalfH;
        const arrowBottom = arrow.y + arrowHalfH;

        const isColliding = (
            carRight > arrowLeft &&
            carLeft < arrowRight &&
            carBottom > arrowTop &&
            carTop < arrowBottom
        );

        if (isColliding) {
            createParticles(arrow.x, arrow.y, '#ffd700', 30, 'explosion');
            gameOver();
            return;
        }

        // Loại bỏ khi ra khỏi màn hình
        if (arrow.x < -100 || arrow.x > canvas.width + 100) {
            arrows.splice(i, 1);
        }
    }
}

// Vẽ đồ họa lên Canvas
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // --- Vẽ lưới điện tử Cyberpunk làm nền ---
    ctx.strokeStyle = 'rgba(191, 85, 236, 0.03)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    // --- Vẽ 3 làn đường ngang ---
    lanes.forEach((laneY, idx) => {
        // Nét đứt ngăn cách đường băng cuộn tiến lên
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 4;
        ctx.setLineDash([25, 20]);
        ctx.lineDashOffset = roadOffset;
        ctx.beginPath();
        ctx.moveTo(0, laneY);
        ctx.lineTo(canvas.width, laneY);
        ctx.stroke();
        ctx.setLineDash([]); // Reset nét đứt

        // Đường biên bảo vệ trên cùng và dưới cùng
        if (idx === 0) {
            ctx.strokeStyle = 'rgba(0, 242, 254, 0.15)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(0, laneY - 45);
            ctx.lineTo(canvas.width, laneY - 45);
            ctx.stroke();
        }
        if (idx === lanes.length - 1) {
            ctx.strokeStyle = 'rgba(0, 242, 254, 0.15)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(0, laneY + 45);
            ctx.lineTo(canvas.width, laneY + 45);
            ctx.stroke();
        }
    });

    // --- Vẽ các hạt phát sáng ---
    particles.forEach(p => {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });

    // --- Vẽ Xe ---
    ctx.save();
    ctx.shadowBlur = 15;
    ctx.shadowColor = car.color;
    
    ctx.fillStyle = '#0f1015';
    ctx.strokeStyle = car.color;
    ctx.lineWidth = 3;
    
    ctx.beginPath();
    // Đầu xe (bên phải)
    ctx.moveTo(car.x + car.width/2 - 10, car.y - 8);
    ctx.lineTo(car.x + car.width/2, car.y);
    ctx.lineTo(car.x + car.width/2 - 10, car.y + 12);
    // Gầm xe
    ctx.lineTo(car.x - car.width/2 + 15, car.y + 12);
    // Đuôi xe
    ctx.lineTo(car.x - car.width/2, car.y + 5);
    ctx.lineTo(car.x - car.width/2, car.y - 12);
    // Kính nóc xe
    ctx.lineTo(car.x - car.width/4, car.y - 12);
    ctx.lineTo(car.x, car.y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Buồng lái kính phát sáng
    ctx.fillStyle = 'rgba(0, 242, 254, 0.6)';
    ctx.strokeStyle = '#00f2fe';
    ctx.shadowColor = '#00f2fe';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(car.x - car.width/8, car.y - 10);
    ctx.lineTo(car.x + 10, car.y - 6);
    ctx.lineTo(car.x + 5, car.y);
    ctx.lineTo(car.x - car.width/6, car.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Vẽ bánh xe
    const drawWheel = (wheelX, wheelY) => {
        ctx.save();
        ctx.translate(wheelX, wheelY);
        ctx.rotate(car.wheelRotation);

        ctx.strokeStyle = '#242635';
        ctx.lineWidth = 4;
        ctx.fillStyle = '#07080c';
        ctx.beginPath();
        ctx.arc(0, 0, car.wheelRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#00f2fe';
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#00f2fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, car.wheelRadius - 4, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.2;
        ctx.shadowBlur = 0;
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * (car.wheelRadius - 4), Math.sin(a) * (car.wheelRadius - 4));
            ctx.stroke();
        }
        ctx.restore();
    };

    drawWheel(car.x - 20, car.y + 12);
    drawWheel(car.x + 20, car.y + 12);

    // --- Vẽ Mũi Tên Chạy Ngang ---
    arrows.forEach(arrow => {
        ctx.save();
        ctx.translate(arrow.x, arrow.y);
        ctx.shadowBlur = 15;
        ctx.shadowColor = arrow.color;
        ctx.fillStyle = arrow.color;
        
        ctx.beginPath();
        if (arrow.direction === 1) {
            ctx.moveTo(-arrow.width/2, -arrow.height/3);
            ctx.lineTo(arrow.width/6, -arrow.height/3);
            ctx.lineTo(arrow.width/6, -arrow.height/2);
            ctx.lineTo(arrow.width/2, 0);
            ctx.lineTo(arrow.width/6, arrow.height/2);
            ctx.lineTo(arrow.width/6, arrow.height/3);
            ctx.lineTo(-arrow.width/2, arrow.height/3);
        } else {
            ctx.moveTo(arrow.width/2, -arrow.height/3);
            ctx.lineTo(-arrow.width/6, -arrow.height/3);
            ctx.lineTo(-arrow.width/6, -arrow.height/2);
            ctx.lineTo(-arrow.width/2, 0);
            ctx.lineTo(-arrow.width/6, arrow.height/2);
            ctx.lineTo(-arrow.width/6, arrow.height/3);
            ctx.lineTo(arrow.width/2, arrow.height/3);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    });
}

function gameLoop(timestamp) {
    if (!gameActive) return;

    const dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    const clampedDt = Math.min(dt, 0.1);

    update(clampedDt);
    draw();

    requestAnimationFrame(gameLoop);
}

// --- 4. Sự kiện khởi động ban đầu ---

btnStartGame.addEventListener('click', startGame);
btnRestart.addEventListener('click', startGame);

function drawInitialScreen() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Vẽ 3 con đường trống
    lanes.forEach(laneY => {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, laneY);
        ctx.lineTo(canvas.width, laneY);
        ctx.stroke();
    });

    // Xe nằm ở làn giữa
    car.y = lanes[1];
    draw();
}

window.addEventListener('load', () => {
    drawInitialScreen();
});
