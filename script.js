const $ = id => document.getElementById(id);
// name, tagline, glass, colour, recipe [amount, ingredient], method, alcohol-free
const DRINKS = [
['Mojito','Fresh and minty','tall','#cfe8a0',['50 ml white rum','25 ml lime juice','20 ml sugar syrup','6–8 mint leaves','Soda water','Crushed ice'],'Gently muddle the mint with syrup and lime. Add rum and ice, stir, top with soda and garnish with mint.'],
['Cosmopolitan','Tart and fruity','martini','#e4506a',['45 ml vodka','15 ml triple sec','30 ml cranberry juice','15 ml lime juice','Ice','Orange or lime twist'],'Shake with ice, strain into a chilled glass and add the twist.'],
['Old Fashioned','Strong and bold','rocks','#c4761b',['60 ml bourbon','1 sugar cube','3 dashes Angostura bitters','1 orange peel','Large ice cube'],'Muddle the sugar with bitters. Add bourbon and ice, stir for 30 seconds, then squeeze the peel over the top.'],
['Margarita','Zesty and salty','martini','#d9e27a',['50 ml tequila','25 ml lime juice','20 ml triple sec','15 ml agave syrup','Salt for the rim','Ice'],'Salt the rim. Shake the rest with ice and strain over fresh ice.'],
['Espresso Martini','Rich coffee','martini','#4a2a18',['50 ml vodka','30 ml coffee liqueur','30 ml fresh espresso','10 ml sugar syrup','Ice','3 coffee beans'],'Shake hard with ice, strain into a chilled glass and float the beans.'],
['Piña Colada','Tropical and creamy','tall','#f7e08a',['60 ml white rum','90 ml pineapple juice','30 ml coconut cream','1 cup crushed ice','Pineapple wedge and cherry'],'Blend until smooth, pour and garnish.'],
['Daiquiri','Clean and sharp','martini','#e9efb8',['60 ml white rum','25 ml lime juice','15 ml sugar syrup','Ice'],'Shake with ice and strain into a chilled glass.'],
['Negroni','Bitter and bright','rocks','#c8321f',['30 ml gin','30 ml Campari','30 ml sweet vermouth','Orange peel','Ice'],'Stir with ice, strain over fresh ice and add the peel.'],
['Whiskey Sour','Sweet and sour','rocks','#e0a33a',['50 ml bourbon','25 ml lemon juice','20 ml sugar syrup','Ice'],'Shake with ice and strain over fresh ice.'],
['Virgin Mojito','Minty, no rum','tall','#d8efb4',['25 ml lime juice','20 ml sugar syrup','6–8 mint leaves','Soda water','Crushed ice'],'Muddle mint with syrup and lime, add ice and top with soda.',true],
['Shirley Temple','Sweet and fizzy','tall','#f0788a',['15 ml grenadine','150 ml ginger ale or lemon-lime soda','Maraschino cherry','Ice'],'Pour over ice, stir gently and add the cherry.',true]
];
const EXTRAS = ['Extra alcohol','More ice','Less sugar','Extra garnish','Make it spicy'];
const GLASS = {
    martini: ['M30 30H90L60 68Z', 'M60 68V100M42 102H78'],
    rocks: ['M34 48H86L80 100H40Z', ''],
    tall: ['M40 18H80L75 104H45Z', 'M68 6L60 60']
};
const art = (glass, colour) => `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="${colour}" opacity=".18"/><path d="${GLASS[glass][0]}" fill="${colour}"/><path d="${GLASS[glass][0]} ${GLASS[glass][1]}" fill="none" stroke="#123b3a" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;

$('menuGrid').innerHTML = DRINKS.map(([name, tag, glass, colour, items, method, free]) => `
    <article class="card" data-type="${free ? 'free' : 'alcohol'}">
        ${art(glass, colour)}<h3>${name}</h3><p>${tag}</p>
        <details><summary>Recipe</summary><ul>${items.map(i => `<li>${i}</li>`).join('')}</ul><p>${method}</p></details>
        <button class="pick" data-drink="${name}">Choose</button>
    </article>`).join('');
$('drink').insertAdjacentHTML('beforeend', DRINKS.map(d => `<option>${d[0]}</option>`).join(''));
$('extras').innerHTML = EXTRAS.map(x => `<label><input type="checkbox" value="${x}"><span>${x}</span></label>`).join('');

function syncExtras() {
    const free = DRINKS.find(d => d[0] === $('drink').value)?.[6];
    const box = document.querySelector('input[value="Extra alcohol"]');
    box.disabled = !!free;
    if (free) box.checked = false;
}
$('drink').addEventListener('change', syncExtras);

$('menuGrid').addEventListener('click', e => {
    const button = e.target.closest('.pick');
    if (!button) return;
    $('drink').value = button.dataset.drink;
    syncExtras();
    $('order').scrollIntoView({ behavior: 'smooth' });
});
$('filters').addEventListener('click', e => {
    const f = e.target.dataset.f;
    if (!f) return;
    for (const b of $('filters').children) b.classList.toggle('on', b === e.target);
    for (const c of $('menuGrid').children) c.hidden = f !== 'all' && c.dataset.type !== f;
});

$('orderForm').addEventListener('submit', async e => {
    e.preventDefault();
    const button = e.target.querySelector('.primary');
    const clean = id => $(id).value.replace(/\s+/g, ' ').trim();
    const extras = [...document.querySelectorAll('#extras input:checked')].map(c => c.value);
    const payload = {
        topic: NTFY_TOPIC, priority: 4, tags: ['cocktail'], title: 'New order: ' + $('drink').value,
        message: ['Name: ' + clean('name'), 'Drink: ' + $('drink').value, 'Extras: ' + extras.join(', '), 'Notes: ' + clean('notes')].join('\n')
    };
    if (location.protocol.startsWith('http')) payload.click = new URL('admin.html', location.href).href;
    button.disabled = true;
    $('status').textContent = 'Sending…';
    try {
        const res = await fetch('https://ntfy.sh/', { method: 'POST', body: JSON.stringify(payload) });
        if (!res.ok) throw new Error(res.status);
        $('status').textContent = `Sent. Your ${$('drink').value} is with the bar.`;
        e.target.reset();
        syncExtras();
    } catch {
        $('status').textContent = 'Not sent. Check your internet connection and try again.';
    }
    button.disabled = false;
});
