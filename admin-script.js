const $ = id => document.getElementById(id);
const STATUS_TOPIC = NTFY_TOPIC + '-status'; // shares "done" and "deleted" between devices
const RANK = { pending: 0, completed: 1, deleted: 2 };
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const load = (key, empty = []) => { try { return JSON.parse(localStorage.getItem(key)) || empty; } catch { return empty; } };
const store = (key, value) => localStorage.setItem(key, JSON.stringify(value));
let timer;

// A status only moves forward, so devices agree whatever order updates arrive in
function apply(orders, ids, status) {
    for (const o of orders) if (ids.includes(o.id) && RANK[status] > RANK[o.status]) o.status = status;
}

// Send queued status changes; anything that fails stays queued for next time
let flushing = false;
async function flush() {
    if (flushing) return;
    flushing = true;
    try {
        let queue;
        while ((queue = load('barQueue')).length) {
            const res = await fetch('https://ntfy.sh/', { method: 'POST', body: JSON.stringify({ topic: STATUS_TOPIC, message: JSON.stringify(queue[0]) }) });
            if (!res.ok) break;
            store('barQueue', load('barQueue').slice(1));
        }
    } catch { /* offline: retry on the next sync */ }
    flushing = false;
}

async function sync() {
    await flush();
    try {
        const res = await fetch(`https://ntfy.sh/${NTFY_TOPIC},${STATUS_TOPIC}/json?poll=1&since=all`, { cache: 'no-store' });
        if (!res.ok) throw new Error(res.status);
        const messages = (await res.text()).split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(m => m.event === 'message');
        const orders = load('barOrders');
        for (const m of messages.filter(m => m.topic === NTFY_TOPIC)) {
            const field = k => (m.message.match(new RegExp('^' + k + ': ?(.*)$', 'm')) || [])[1] || '';
            if (!field('Drink') || orders.some(o => o.id === m.id)) continue;
            orders.push({ id: m.id, time: m.time * 1000, status: 'pending', name: field('Name'), drink: field('Drink'), extras: field('Extras'), notes: field('Notes') });
        }
        for (const m of messages.filter(m => m.topic === STATUS_TOPIC)) {
            try { const u = JSON.parse(m.message); apply(orders, u.ids, u.status); } catch { /* ignore bad messages */ }
        }
        store('barOrders', orders);
        $('syncError').hidden = true;
    } catch {
        $('syncError').hidden = false;
    }
    render();
}

function render() {
    const orders = load('barOrders').filter(o => o.status !== 'deleted')
        .sort((a, b) => RANK[a.status] - RANK[b.status] || b.time - a.time);
    $('total').textContent = orders.length;
    $('pending').textContent = orders.filter(o => o.status === 'pending').length;
    $('today').textContent = orders.filter(o => new Date(o.time).toDateString() === new Date().toDateString()).length;
    $('orders').innerHTML = orders.map(o => `
        <article class="order ${o.status}" data-id="${esc(o.id)}">
            <h3>${esc(o.drink)}</h3>
            <p>${esc(o.name)}, ${new Date(o.time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
            ${o.extras ? `<p>Extras: ${esc(o.extras)}</p>` : ''}${o.notes ? `<p class="note">Notes: ${esc(o.notes)}</p>` : ''}
            ${o.status === 'pending' ? '<button data-set="completed">Mark done</button>' : '<span>Done</span>'}
            <button data-set="deleted">Delete</button>
        </article>`).join('') || '<p class="empty">No orders yet. New ones appear here by themselves.</p>';
}

function change(ids, status) {
    if (!ids.length) return;
    const orders = load('barOrders');
    apply(orders, ids, status);
    store('barOrders', orders);
    const queue = load('barQueue');
    for (let i = 0; i < ids.length; i += 100) queue.push({ ids: ids.slice(i, i + 100), status });
    store('barQueue', queue);
    render();
    flush();
}

$('orders').addEventListener('click', e => {
    const status = e.target.dataset.set;
    if (!status || (status === 'deleted' && !confirm('Delete this order?'))) return;
    change([e.target.closest('.order').dataset.id], status);
});
$('clear').onclick = () => confirm('Clear all completed orders?') && change(load('barOrders').filter(o => o.status === 'completed').map(o => o.id), 'deleted');
$('refresh').onclick = sync;

function open() {
    $('login').hidden = true;
    $('dashboard').hidden = false;
    render();
    sync();
    timer = setInterval(() => document.hidden || sync(), 20000);
}
$('login').addEventListener('submit', async e => {
    e.preventDefault();
    if (!crypto.subtle) return $('loginError').textContent = 'Open this page from an https address to log in.';
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode($('password').value.trim()));
    const hash = [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (hash !== ADMIN_HASH) return $('loginError').textContent = 'Wrong password.';
    sessionStorage.setItem('barAdmin', ADMIN_HASH);
    e.target.reset();
    open();
});
$('logout').onclick = () => { clearInterval(timer); sessionStorage.removeItem('barAdmin'); location.reload(); };
if (sessionStorage.getItem('barAdmin') === ADMIN_HASH) open();
