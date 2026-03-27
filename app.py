from flask import Flask, render_template, request
from flask_socketio import SocketIO, emit, join_room
import uuid

app = Flask(__name__)
app.config['SECRET_KEY'] = 'secret!'
socketio = SocketIO(app, cors_allowed_origins="*")

waiting_users = []
rooms = {}

@app.route('/')
def index():
    return render_template('index.html')

@socketio.on('connect')
def handle_connect():
    print("User connected:", request.sid)

    if waiting_users:
        partner = waiting_users.pop(0)
        room = str(uuid.uuid4())

        rooms[request.sid] = room
        rooms[partner] = room

        join_room(room, sid=request.sid)
        join_room(room, sid=partner)

        emit('matched', {'msg': 'Partner found!'}, room=room)
    else:
        waiting_users.append(request.sid)
        emit('waiting', {'msg': 'Waiting for partner...'})

@socketio.on('send_message')
def handle_message(data):
    room = rooms.get(request.sid)
    if room:
        emit('receive_message', {
            'msg': data['msg'],
            'sender': request.sid
        }, room=room)

@socketio.on('disconnect')
def handle_disconnect():
    print("User disconnected:", request.sid)

    if request.sid in waiting_users:
        waiting_users.remove(request.sid)

    room = rooms.get(request.sid)
    if room:
        emit('partner_left', {'msg': 'Partner disconnected'}, room=room)

        for user in list(rooms):
            if rooms[user] == room:
                rooms.pop(user)

@socketio.on('skip')
def handle_skip():
    sid = request.sid

    # If user is waiting, remove from queue
    if sid in waiting_users:
        waiting_users.remove(sid)

    room = rooms.get(sid)

    if room:
        # Notify partner
        emit('partner_left', {'msg': 'Stranger skipped'}, room=room)

        # Remove both users from room mapping
        for user in list(rooms):
            if rooms[user] == room:
                rooms.pop(user)

    # Add user back to queue
    if waiting_users:
        partner = waiting_users.pop(0)
        new_room = str(uuid.uuid4())

        rooms[sid] = new_room
        rooms[partner] = new_room

        join_room(new_room, sid=sid)
        join_room(new_room, sid=partner)

        emit('matched', {'msg': 'New partner found!'}, room=new_room)
    else:
        waiting_users.append(sid)
        emit('waiting', {'msg': 'Looking for new partner...'})

@socketio.on('typing')
def handle_typing():
    room = rooms.get(request.sid)
    if room:
        emit('typing', {'sender': request.sid}, room=room)

@socketio.on('stop_typing')
def handle_stop_typing():
    room = rooms.get(request.sid)
    if room:
        emit('stop_typing', {'sender': request.sid}, room=room)

if __name__ == '__main__':
    socketio.run(app, host="0.0.0.0", port=5000)