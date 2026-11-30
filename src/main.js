/*
 * UI trình duyệt cho lô tô. Luật nằm trong loto-logic.js (window.Loto).
 */
(function () {
  const { ROWS, createTicket, createCaller, isRowComplete, isFullComplete } = Loto;

  const BOT_COUNT = 2;
  const AUTO_MS = 3000;

  let caller;
  let playerTicket;
  let playerMarks;
  let bots;
  let rowWinners;
  let gameOver;
  let autoTimer = null;

  const $ = (id) => document.getElementById(id);

  const isCalled = (n) => caller.isCalled(n);
  const isPlayerHit = (n) => playerMarks.has(n) && caller.isCalled(n);
  const isBotHit = (n) => caller.isCalled(n);

  function setStatus(text) {
    $('status').textContent = text;
  }

  function newGame() {
    stopAuto();
    caller = createCaller();
    playerTicket = createTicket();
    playerMarks = new Set();
    bots = Array.from({ length: BOT_COUNT }, (_, i) => ({
      name: `Máy ${i + 1}`,
      ticket: createTicket(),
    }));
    rowWinners = new Array(ROWS).fill(null);
    gameOver = null;
    $('auto-toggle').checked = false;
    setStatus('Bấm "Quay số" hoặc bật tự động quay để bắt đầu.');
    render();
  }

  function endGame(winner) {
    gameOver = winner;
    stopAuto();
  }

  // Máy tự đánh dấu mọi số đã gọi. Trả về danh sách thông báo.
  function checkBots() {
    const notes = [];
    for (const bot of bots) {
      for (let r = 0; r < ROWS; r++) {
        if (rowWinners[r] === null && isRowComplete(bot.ticket, r, isBotHit)) {
          rowWinners[r] = bot.name;
          notes.push(`${bot.name} ăn lô hàng ${r + 1}`);
        }
      }
      if (isFullComplete(bot.ticket, isBotHit)) {
        endGame(bot.name);
        notes.push(`${bot.name} KINH! Ván kết thúc`);
        break;
      }
    }
    return notes;
  }

  function drawNumber() {
    if (gameOver) return;
    const n = caller.draw();
    if (n === null) {
      stopAuto();
      setStatus('Đã quay hết 90 số, không ai kinh.');
      render();
      return;
    }
    const notes = checkBots();
    setStatus([`Số ${n}`, ...notes].join(' · '));
    render(n);
  }

  function togglePlayerCell(n) {
    if (gameOver) return;
    if (!isCalled(n)) {
      setStatus(`Số ${n} chưa được gọi.`);
      return;
    }
    if (playerMarks.has(n)) playerMarks.delete(n);
    else playerMarks.add(n);
    render();
  }

  function claimLo() {
    if (gameOver) return;
    const claimed = [];
    const taken = [];
    let anyComplete = false;
    for (let r = 0; r < ROWS; r++) {
      if (!isRowComplete(playerTicket, r, isPlayerHit)) continue;
      anyComplete = true;
      if (rowWinners[r] === null) {
        rowWinners[r] = 'Bạn';
        claimed.push(r + 1);
      } else {
        taken.push(r + 1);
      }
    }
    if (!anyComplete) {
      setStatus('Chưa hàng nào đủ 5 số đã đánh dấu.');
    } else {
      const parts = [];
      if (claimed.length) parts.push(`Bạn ăn lô hàng ${claimed.join(', ')}`);
      if (taken.length) parts.push(`hàng ${taken.join(', ')} đã có người ăn`);
      setStatus(parts.join(' · '));
    }
    render();
  }

  function claimKinh() {
    if (gameOver) return;
    if (isFullComplete(playerTicket, isPlayerHit)) {
      endGame('Bạn');
      setStatus('Bạn KINH! Ván kết thúc. Bấm "Ván mới" để chơi lại.');
    } else {
      setStatus('Chưa đủ 15 số đã đánh dấu. Kiểm tra lại nhé!');
    }
    render();
  }

  function startAuto() {
    if (autoTimer || gameOver) return;
    autoTimer = setInterval(drawNumber, AUTO_MS);
  }

  function stopAuto() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    const toggle = $('auto-toggle');
    if (toggle) toggle.checked = false;
  }

  function renderBoard(latest) {
    const board = $('board');
    board.innerHTML = '';
    for (let n = 1; n <= 90; n++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.textContent = n;
      if (isCalled(n)) cell.classList.add('called');
      if (n === latest) cell.classList.add('latest');
      board.appendChild(cell);
    }
  }

  function renderTicket() {
    const table = $('ticket');
    table.innerHTML = '';
    playerTicket.forEach((row) => {
      const tr = document.createElement('tr');
      row.forEach((n) => {
        const td = document.createElement('td');
        if (n === null) {
          td.className = 'empty';
        } else {
          td.className = 'num';
          td.textContent = n;
          if (playerMarks.has(n)) td.classList.add('marked');
          td.addEventListener('click', () => togglePlayerCell(n));
        }
        tr.appendChild(td);
      });
      table.appendChild(tr);
    });
  }

  function render(latest) {
    const history = caller.history();
    $('current').textContent = history.length ? history[history.length - 1] : '--';
    $('recent').textContent = history.slice(-10).reverse().join(' · ');
    $('row-status').textContent = rowWinners
      .map((w, i) => `Hàng ${i + 1}: ${w ?? 'chưa ai'}`)
      .join(' | ');
    $('winner').textContent = gameOver ? `Người thắng: ${gameOver}` : '';
    const finished = Boolean(gameOver) || caller.remaining() === 0;
    $('draw-btn').disabled = finished;
    $('auto-toggle').disabled = finished;
    renderTicket();
    renderBoard(latest ?? (history.length ? history[history.length - 1] : null));
  }

  $('draw-btn').addEventListener('click', drawNumber);
  $('lo-btn').addEventListener('click', claimLo);
  $('kinh-btn').addEventListener('click', claimKinh);
  $('new-btn').addEventListener('click', newGame);
  $('auto-toggle').addEventListener('change', (e) => {
    if (e.target.checked) startAuto();
    else {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
      }
    }
  });

  newGame();
})();
