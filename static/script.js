const socket = io();

const chat = document.getElementById("chat");
const status = document.getElementById("status");
const input = document.getElementById("message");

let typingTimeout;
let typingIndicator = null;

socket.on("connect", () => {
    console.log("Connected:", socket.id);
});

// Waiting state
socket.on("waiting", (data) => {
    status.innerText = data.msg;
});

// Matched
socket.on("matched", (data) => {
    status.innerText = data.msg;

    const div = document.createElement("div");
    div.className = "text-center text-gray-400 text-sm bg-gray-800 px-3 py-2 rounded";
    div.innerText = "👋 Say Hi to start chatting!";
    chat.appendChild(div);
});

// Receive message
socket.on("receive_message", (data) => {
    const myId = socket.id;

    // Remove typing indicator if visible
    if (typingIndicator) {
        typingIndicator.remove();
        typingIndicator = null;
    }

    if (data.sender === myId) {
        addMessage("You", data.msg, "right");
    } else {
        addMessage("Stranger", data.msg, "left");
    }
});

// Partner left
socket.on("partner_left", (data) => {
    status.innerText = data.msg;

    if (typingIndicator) {
        typingIndicator.remove();
        typingIndicator = null;
    }

    const div = document.createElement("div");
    div.className = "text-center text-gray-400 text-sm";
    div.innerText = "⚠️ Stranger disconnected. Click Skip to find new.";
    chat.appendChild(div);
});

// Typing indicator (show)
socket.on("typing", (data) => {
    if (data.sender === socket.id) return;

    if (!typingIndicator) {
        typingIndicator = document.createElement("div");
        typingIndicator.className = "text-gray-400 text-sm italic";
        typingIndicator.innerText = "Stranger is typing...";
        chat.appendChild(typingIndicator);

        chat.scrollTop = chat.scrollHeight;
    }
});

// Typing indicator (remove)
socket.on("stop_typing", (data) => {
    if (data.sender === socket.id) return;

    if (typingIndicator) {
        typingIndicator.remove();
        typingIndicator = null;
    }
});

// Detect typing
input.addEventListener("input", () => {
    socket.emit("typing");

    clearTimeout(typingTimeout);

    typingTimeout = setTimeout(() => {
        socket.emit("stop_typing");
    }, 1000);
});

// Send message
function sendMessage() {
    const msg = input.value.trim();

    if (!msg) return;

    socket.emit("send_message", { msg });

    input.value = "";

    // Stop typing when message sent
    socket.emit("stop_typing");
}

// Add message UI
function addMessage(sender, msg, side) {
    const div = document.createElement("div");

    div.className =
        "p-2 max-w-xs rounded " +
        (side === "right"
            ? "bg-blue-500 ml-auto text-right"
            : "bg-gray-700 mr-auto text-left");

    div.innerHTML = `<b>${sender}:</b> ${msg}`;
    chat.appendChild(div);

    chat.scrollTop = chat.scrollHeight;
}

// Skip chat
function skipChat() {
    socket.emit("skip");

    chat.innerHTML = "";
    status.innerText = "Finding new partner...";

    if (typingIndicator) {
        typingIndicator.remove();
        typingIndicator = null;
    }
}