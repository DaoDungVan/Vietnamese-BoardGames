/* global io */
(function () {
  const socket = io();
  let view = null;

  const $ = (id) => document.getElementById(id);

  function text(message) {
    return Array.isArray(message) ? message.join(', ') : String(message);
  }

  function showError(message) {
    if (view) $('status').textContent = text(message);
    else $('lobby-error').textContent = text(message);
  }

  $('pin').addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
  });
  $('create-btn').addEventListener('click', () => {
    $('lobby-error').textContent = '';
    socket.emit('room:create', { name: $('name').value });
  });
  $('join-btn').addEventListener('click', () => {
    $('lobby-error').textContent = '';
    socket.emit('room:join', { code: $('pin').value, name: $('name').value });
  });
  $('start-btn').addEventListener('click', () => socket.emit('room:start'));
  $('lo-btn').addEventListener('click', () => socket.emit('game:lo'));
  $('kinh-btn').addEventListener('click', () => socket.emit('game:kinh'));
  $('leave-btn').addEventListener('click', () => location.reload());

  socket.on('room:state', (state) => {
    view = state;
    $('lobby').hidden = true;
    $('room').hidden = false;
    render();
  });
  socket.on('room:error', ({ message }) => showError(message));
  socket.on('room:message', ({ message }) => {
    $('status').textContent = message;
  });
  socket.on('exception', ({ message }) => showError(message));
  socket.on('disconnect', () => {
    $('status').textContent = 'Mất kết nối, đang thử kết nối lại...';
  });

  function renderWaiting() {
    const list = $('player-list');
    list.innerHTML = '';
    view.players.forEach((p) => {
      const li = document.createElement('li');
      li.textContent = p.isHost ? `${p.name} (chủ phòng)` : p.name;
      list.appendChild(li);
    });
    $('start-btn').hidden = !view.isHost;
    $('wait-msg').textContent = view.isHost
      ? 'Chia sẻ mã phòng để bạn bè vào, rồi bấm Bắt đầu.'
      : 'Chờ chủ phòng bắt đầu...';
  }

  function renderBoard() {
    const board = $('board');
    board.innerHTML = '';
    const called = new Set(view.history);
    for (let n = 1; n <= 90; n++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.textContent = n;
      if (called.has(n)) cell.classList.add('called');
      if (n === view.latest) cell.classList.add('latest');
      board.appendChild(cell);
    }
  }

  function renderTicket() {
    const table = $('ticket');
    table.innerHTML = '';
    const marks = new Set(view.marks);
    const canMark = view.status === 'playing';
    view.ticket.forEach((row) => {
      const tr = document.createElement('tr');
      row.forEach((n) => {
        const td = document.createElement('td');
        if (n === null) {
          td.className = 'empty';
        } else {
          td.className = 'num';
          td.textContent = n;
          if (marks.has(n)) td.classList.add('marked');
          td.addEventListener('click', () => {
            if (canMark) socket.emit('game:mark', { number: n });
          });
        }
        tr.appendChild(td);
      });
      table.appendChild(tr);
    });
  }

  function render() {
    $('pin-display').textContent = view.code;
    const started = view.status !== 'waiting';
    $('waiting').hidden = started;
    $('playing').hidden = !started;
    if (!started) {
      renderWaiting();
      return;
    }

    $('current').textContent = view.latest ?? '--';
    $('recent').textContent = view.history.slice(-10).reverse().join(' · ');
    $('notes').textContent = view.notes.join(' · ');
    $('row-status').textContent = view.rowWinners
      .map((w, i) => `Hàng ${i + 1}: ${w ?? 'chưa ai'}`)
      .join(' | ');
    $('winner').textContent = view.winner ? `Người thắng: ${view.winner}` : '';
    $('lo-btn').disabled = view.status !== 'playing';
    $('kinh-btn').disabled = view.status !== 'playing';
    renderTicket();
    renderBoard();
  }
})();
